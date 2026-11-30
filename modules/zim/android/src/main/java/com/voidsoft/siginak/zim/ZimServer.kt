package com.voidsoft.siginak.zim

import android.net.Uri
import android.util.Log
import org.kiwix.libzim.Entry
import java.io.BufferedInputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.security.SecureRandom
import java.util.concurrent.Executors

/**
 * WebView için yerel makale sunucusu. Yalnızca 127.0.0.1'i dinler (dışarıya kapalı, internet gerekmez).
 * Adres: http://127.0.0.1:PORT/ANAHTAR/<arşivId>/<zimYolu>. Rastgele anahtar, aynı telefondaki başka
 * uygulamaların bu sunucuyu kullanmasını engeller. ZIM içi göreli linkler ve resimler bu düzenle çalışır.
 */
class ZimServer(private val lookup: (String, String) -> Entry?) {
  private val token: String = ByteArray(12).also { SecureRandom().nextBytes(it) }
    .joinToString("") { "%02x".format(it) }
  private var socket: ServerSocket? = null
  private val pool = Executors.newFixedThreadPool(4)
  @Volatile var baseUrl: String = ""
    private set

  fun start() {
    val ss = ServerSocket(0, 50, InetAddress.getByName("127.0.0.1"))
    socket = ss
    baseUrl = "http://127.0.0.1:${ss.localPort}/$token"
    Thread({
      while (!ss.isClosed) {
        try {
          val c = ss.accept()
          pool.execute { handle(c) }
        } catch (_: Exception) {
          // kapatıldı
        }
      }
    }, "ZimServer").apply { isDaemon = true }.start()
    Log.i("ZimServer", "dinleniyor port=${ss.localPort}")
  }

  fun stop() {
    try { socket?.close() } catch (_: Exception) {}
    pool.shutdownNow()
  }

  private fun readLine(inp: BufferedInputStream): String {
    val sb = StringBuilder()
    while (true) {
      val b = inp.read()
      if (b < 0 || b == '\n'.code) break
      if (b != '\r'.code) sb.append(b.toChar())
    }
    return sb.toString()
  }

  private fun handle(c: Socket) {
    c.use { sock ->
      try {
        sock.soTimeout = 15000
        val inp = BufferedInputStream(sock.getInputStream())
        val reqLine = readLine(inp)
        while (readLine(inp).isNotEmpty()) { /* başlıkları atla */ }
        val parts = reqLine.split(" ")
        if (parts.size < 2) return
        val method = parts[0]
        val rawPath = parts[1].substringBefore('?').substringBefore('#')
        val out = sock.getOutputStream()
        val prefix = "/$token/"
        if (!rawPath.startsWith(prefix)) return send(out, 403, "text/plain", "yasak".toByteArray(), method)
        val rest = rawPath.removePrefix(prefix)
        val slash = rest.indexOf('/')
        if (slash <= 0) return send(out, 404, "text/plain", "yok".toByteArray(), method)
        val id = rest.substring(0, slash)
        // Uri.decode '+' karakterini boşluğa çevirmez (ZIM yollarında '+' olabilir)
        val zimPath = Uri.decode(rest.substring(slash + 1))
        val entry = lookup(id, zimPath) ?: return send(out, 404, "text/html; charset=utf-8", notFound(zimPath), method)
        if (entry.isRedirect) {
          val target = entry.redirectEntry.path
          val loc = "$prefix$id/" + target.split('/').joinToString("/") { Uri.encode(it) }
          val hdr = "HTTP/1.1 302 Found\r\nLocation: $loc\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
          out.write(hdr.toByteArray())
          out.flush()
          return
        }
        val item = entry.getItem(true)
        val data = item.data.data
        val mime = item.mimetype?.ifEmpty { null } ?: "application/octet-stream"
        val ct = if (mime.startsWith("text/") && !mime.contains("charset")) "$mime; charset=utf-8" else mime
        send(out, 200, ct, data, method)
      } catch (e: Exception) {
        Log.w("ZimServer", "istek hatasi: ${e.message}")
      }
    }
  }

  private fun notFound(path: String) =
    "<html><body style='font-family:sans-serif;padding:24px'><h2>Sayfa bu arşivde yok</h2><p>${
      path.replace("<", "&lt;")
    }</p></body></html>".toByteArray()

  private fun send(out: OutputStream, code: Int, type: String, body: ByteArray, method: String) {
    val status = when (code) { 200 -> "OK"; 403 -> "Forbidden"; else -> "Not Found" }
    val hdr = "HTTP/1.1 $code $status\r\nContent-Type: $type\r\nContent-Length: ${body.size}\r\n" +
      "Cache-Control: max-age=86400\r\nConnection: close\r\n\r\n"
    out.write(hdr.toByteArray())
    if (method != "HEAD") out.write(body)
    out.flush()
  }
}
