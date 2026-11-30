package com.voidsoft.siginak.zim

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.text.Html
import android.util.Log
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.kiwix.libkiwix.JNIKiwix
import org.kiwix.libzim.Archive
import org.kiwix.libzim.Entry
import org.kiwix.libzim.Query
import org.kiwix.libzim.Searcher
import org.kiwix.libzim.SuggestionSearcher
import java.io.File
import java.util.concurrent.ConcurrentHashMap

/**
 * ZIM arşivleri (Kiwix). Dosya ya yoldan (MANAGE_EXTERNAL_STORAGE ile /storage/XXXX-XXXX/OFFLINE/kiwix/...)
 * ya da SAF content:// URI'sinden ParcelFileDescriptor → FileDescriptor ile açılır; dosya KOPYALANMAZ.
 * Makaleler WebView'e 127.0.0.1 üzerindeki küçük bir sunucudan verilir (ZimServer).
 */
class ZimModule : Module() {
  class Holder(
    val id: String,
    val archive: Archive,
    val source: String,
    val pfd: ParcelFileDescriptor?,
  ) {
    @Volatile var searcher: Searcher? = null
    @Volatile var suggester: SuggestionSearcher? = null
    val lock = Any()
  }

  private val archives = ConcurrentHashMap<String, Holder>()
  private var server: ZimServer? = null
  @Volatile private var jniReady = false

  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "Uygulama bağlamı yok", null)

  private fun ensureJni() {
    if (jniReady) return
    synchronized(this) {
      if (!jniReady) {
        JNIKiwix(context) // libzim/libkiwix native kütüphanelerini ve ICU verisini yükler
        jniReady = true
      }
    }
  }

  private fun meta(a: Archive, key: String): String = try {
    a.getMetadata(key)
  } catch (_: Exception) {
    ""
  }

  private fun info(h: Holder): Map<String, Any?> {
    val a = h.archive
    return mapOf(
      "id" to h.id,
      "source" to h.source,
      "title" to meta(a, "Title").ifEmpty { File(a.filename ?: h.source).nameWithoutExtension },
      "name" to meta(a, "Name"),
      "description" to meta(a, "Description"),
      "language" to meta(a, "Language"),
      "date" to meta(a, "Date"),
      "articleCount" to a.articleCount,
      "size" to a.filesize.toDouble(),
      "hasFulltext" to a.hasFulltextIndex(),
      "mainPath" to mainPath(a),
    )
  }

  private fun mainPath(a: Archive): String = try {
    resolve(a.mainEntry).path
  } catch (_: Exception) {
    ""
  }

  /** Yönlendirmeleri sonuna kadar izler. */
  private fun resolve(e: Entry): Entry {
    var cur = e
    var guard = 0
    while (cur.isRedirect && guard++ < 16) cur = cur.redirectEntry
    return cur
  }

  private fun holder(id: String) =
    archives[id] ?: throw CodedException("ERR_NO_ARCHIVE", "Arşiv açık değil: $id", null)

  private fun targets(ids: List<String>?): List<Holder> =
    if (ids.isNullOrEmpty()) archives.values.toList() else ids.mapNotNull { archives[it] }

  fun getEntryForServer(id: String, path: String): Entry? {
    val h = archives[id] ?: return null
    return try {
      h.archive.getEntryByPath(path)
    } catch (_: Exception) {
      null
    }
  }

  override fun definition() = ModuleDefinition {
    Name("ZimModule")

    OnDestroy {
      server?.stop()
      archives.values.forEach { h ->
        try { h.archive.dispose() } catch (_: Exception) {}
        try { h.pfd?.close() } catch (_: Exception) {}
      }
      archives.clear()
    }

    /** Yol ya da content:// URI ile arşiv açar. Aynı arşiv zaten açıksa onu döndürür. */
    AsyncFunction("openArchive") Coroutine { uriOrPath: String ->
      withContext(Dispatchers.IO) {
        ensureJni()
        archives.values.firstOrNull { it.source == uriOrPath }?.let { return@withContext info(it) }
        val t0 = System.currentTimeMillis()
        var pfd: ParcelFileDescriptor? = null
        val archive = try {
          if (uriOrPath.startsWith("content://")) {
            val uri = Uri.parse(uriOrPath)
            try {
              context.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION)
            } catch (_: Exception) {
              // Seçici kalıcı izin vermediyse bu oturumluk açılır.
            }
            pfd = context.contentResolver.openFileDescriptor(uri, "r")
              ?: throw CodedException("ERR_OPEN", "Dosya açılamadı", null)
            Archive(pfd.fileDescriptor)
          } else {
            val f = File(uriOrPath.removePrefix("file://"))
            if (!f.exists()) throw CodedException("ERR_NOT_FOUND", "Dosya bulunamadı: ${f.absolutePath}", null)
            Archive(f.absolutePath)
          }
        } catch (e: CodedException) {
          pfd?.close()
          throw e
        } catch (e: Exception) {
          pfd?.close()
          throw CodedException("ERR_ZIM", "ZIM dosyası açılamadı (bozuk ya da desteklenmiyor): ${e.message}", e)
        }
        val id = try { archive.uuid } catch (_: Exception) { uriOrPath.hashCode().toString() }
        archives[id]?.let {
          // Aynı arşiv farklı yoldan açılmış: yenisini bırak.
          archive.dispose(); pfd?.close(); return@withContext info(it)
        }
        val h = Holder(id, archive, uriOrPath, pfd)
        archives[id] = h
        Log.i("ZimModule", "acildi $uriOrPath id=$id ${System.currentTimeMillis() - t0} ms, fd=${pfd != null}")
        info(h)
      }
    }

    Function("listArchives") { archives.values.map { info(it) } }

    Function("closeArchive") { id: String ->
      archives.remove(id)?.let { h ->
        try { h.searcher?.dispose() } catch (_: Exception) {}
        try { h.suggester?.dispose() } catch (_: Exception) {}
        try { h.archive.dispose() } catch (_: Exception) {}
        try { h.pfd?.close() } catch (_: Exception) {}
      }
      null
    }

    /** Tam metin arama (Xapian). ids boşsa tüm açık arşivlerde. */
    AsyncFunction("search") Coroutine { query: String, limit: Int, ids: List<String>? ->
      withContext(Dispatchers.IO) {
        val out = ArrayList<Map<String, Any?>>()
        for (h in targets(ids)) {
          if (!h.archive.hasFulltextIndex()) continue
          synchronized(h.lock) {
            val s = h.searcher ?: Searcher(h.archive).also { h.searcher = it }
            val it = s.search(Query(query)).getResults(0, limit)
            while (it.hasNext()) {
              val e = it.next()
              out.add(
                mapOf(
                  "archiveId" to h.id,
                  "path" to e.path,
                  "title" to e.title,
                  "snippet" to (try { it.snippet } catch (_: Exception) { "" }),
                  "score" to (try { it.score } catch (_: Exception) { 0 }),
                ),
              )
            }
          }
        }
        out
      }
    }

    /** Başlık önerileri (yazarken). */
    AsyncFunction("suggest") Coroutine { prefix: String, limit: Int, ids: List<String>? ->
      withContext(Dispatchers.IO) {
        val out = ArrayList<Map<String, Any?>>()
        for (h in targets(ids)) {
          synchronized(h.lock) {
            val s = h.suggester ?: SuggestionSearcher(h.archive).also { h.suggester = it }
            val it = s.suggest(prefix).getResults(0, limit)
            while (it.hasNext()) {
              val e = it.next()
              out.add(mapOf("archiveId" to h.id, "path" to e.path, "title" to e.title))
            }
          }
        }
        out
      }
    }

    AsyncFunction("getArticle") Coroutine { id: String, path: String ->
      withContext(Dispatchers.IO) {
        val h = holder(id)
        val e = try {
          resolve(h.archive.getEntryByPath(path))
        } catch (_: Exception) {
          throw CodedException("ERR_NO_ENTRY", "Makale bulunamadı: $path", null)
        }
        val item = e.getItem(true)
        val mime = item.mimetype ?: ""
        mapOf(
          "archiveId" to id,
          "path" to e.path,
          "title" to e.title,
          "mimetype" to mime,
          "html" to if (mime.startsWith("text/")) String(item.data.data, Charsets.UTF_8) else "",
        )
      }
    }

    /** Makalenin temiz düz metni (RAG ve okuma için). maxChars ≤ 0 ise tamamı. */
    AsyncFunction("getArticleText") Coroutine { id: String, path: String, maxChars: Int ->
      withContext(Dispatchers.IO) {
        val h = holder(id)
        val e = try {
          resolve(h.archive.getEntryByPath(path))
        } catch (_: Exception) {
          throw CodedException("ERR_NO_ENTRY", "Makale bulunamadı: $path", null)
        }
        val html = String(e.getItem(true).data.data, Charsets.UTF_8)
        val text = htmlToText(html)
        mapOf(
          "archiveId" to id,
          "path" to e.path,
          "title" to e.title,
          "text" to if (maxChars > 0 && text.length > maxChars) text.substring(0, maxChars) else text,
        )
      }
    }

    /** Makale sunucusunu başlatır; taban adresi döndürür: http://127.0.0.1:PORT/ANAHTAR */
    Function("startServer") {
      val s = server ?: ZimServer { id, path -> getEntryForServer(id, path) }.also {
        it.start()
        server = it
      }
      s.baseUrl
    }
  }

  companion object {
    private val DROP = Regex(
      "<(script|style|noscript|sup|table|figure|math)[^>]*>[\\s\\S]*?</\\1>",
      RegexOption.IGNORE_CASE,
    )
    private val BREAKS = Regex("</(p|li|h[1-6]|tr|div|dd|dt|blockquote)>|<br\\s*/?>", RegexOption.IGNORE_CASE)
    private val LI = Regex("<li[^>]*>", RegexOption.IGNORE_CASE)
    private val HEAD = Regex("<h([1-6])[^>]*>", RegexOption.IGNORE_CASE)

    /** HTML'den okunur düz metin: betik/stil/tablo/dipnot atılır, paragraflar korunur. */
    fun htmlToText(html: String): String {
      var s = DROP.replace(html, " ")
      s = HEAD.replace(s, "\n\n## ")
      s = LI.replace(s, "\n• ")
      s = BREAKS.replace(s, "\n")
      // Html.fromHtml boşlukları yuttuğu için satır sonlarını işaretle koru
      s = s.replace("\n", " ")
      var t = Html.fromHtml(s, Html.FROM_HTML_MODE_LEGACY).toString()
      t = t.replace(' ', '\n').replace(' ', ' ').replace('￼', ' ')
      t = t.replace(Regex("[ \\t]+"), " ").replace(Regex(" *\n *"), "\n").replace(Regex("\n{3,}"), "\n\n")
      return t.trim()
    }
  }
}
