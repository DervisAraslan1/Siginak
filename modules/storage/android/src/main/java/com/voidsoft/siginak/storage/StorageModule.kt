package com.voidsoft.siginak.storage

import android.app.ActivityManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Debug
import android.os.Environment
import android.os.StatFs
import android.os.storage.StorageManager
import android.provider.OpenableColumns
import android.provider.Settings
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.File
import java.io.FileInputStream
import java.io.FileOutputStream
import java.io.InputStream
import java.util.concurrent.ConcurrentHashMap

/**
 * Depolama yardimcilari: USB'deki OFFLINE klasorunu bulma, tum dosyalara erisim izni,
 * ilerleme bildirimli buyuk dosya kopyalama (GGUF modelleri icin), bellek istatistikleri.
 */
class StorageModule : Module() {
  private val cancelled = ConcurrentHashMap<String, Boolean>()

  private val context: Context
    get() = appContext.reactContext ?: throw CodedException("ERR_NO_CONTEXT", "Uygulama baglami yok", null)

  override fun definition() = ModuleDefinition {
    Name("StorageModule")

    Events("onCopyProgress")

    Function("hasAllFilesAccess") {
      Build.VERSION.SDK_INT < Build.VERSION_CODES.R || Environment.isExternalStorageManager()
    }

    Function("requestAllFilesAccess") {
      val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
        data = Uri.parse("package:${context.packageName}")
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
      }
      try {
        context.startActivity(intent)
      } catch (e: Exception) {
        context.startActivity(
          Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        )
      }
      null
    }

    /** Takili depolama birimleri; her biri icin OFFLINE klasoru varsa yolu. */
    Function("listVolumes") {
      val sm = context.getSystemService(Context.STORAGE_SERVICE) as StorageManager
      sm.storageVolumes.map { v ->
        val dir: File? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) v.directory else null
        val offline = dir?.let { d ->
          d.listFiles()?.firstOrNull { it.isDirectory && it.name.equals("OFFLINE", ignoreCase = true) }
            ?: File(d, "OFFLINE").takeIf { f -> f.isDirectory }
        }
        mapOf(
          "label" to (v.getDescription(context) ?: ""),
          "uuid" to (v.uuid ?: ""),
          "removable" to v.isRemovable,
          "primary" to v.isPrimary,
          "state" to v.state,
          "path" to (dir?.absolutePath ?: ""),
          "offlinePath" to (offline?.absolutePath ?: "")
        )
      }
    }

    Function("listDir") { path: String ->
      val dir = File(path)
      (dir.listFiles() ?: emptyArray()).sortedBy { it.name.lowercase() }.map {
        mapOf(
          "name" to it.name,
          "path" to it.absolutePath,
          "isDir" to it.isDirectory,
          "size" to if (it.isFile) it.length().toDouble() else 0.0
        )
      }
    }

    Function("freeBytes") { path: String ->
      StatFs(path).availableBytes.toDouble()
    }

    /** Dosya adi ve boyutu (content:// veya duz yol). */
    AsyncFunction("statSource") Coroutine { src: String ->
      withContext(Dispatchers.IO) {
        if (src.startsWith("content://")) {
          var name = ""
          var size = -1.0
          context.contentResolver.query(Uri.parse(src), null, null, null, null)?.use { c ->
            if (c.moveToFirst()) {
              val ni = c.getColumnIndex(OpenableColumns.DISPLAY_NAME)
              val si = c.getColumnIndex(OpenableColumns.SIZE)
              if (ni >= 0) name = c.getString(ni) ?: ""
              if (si >= 0 && !c.isNull(si)) size = c.getLong(si).toDouble()
            }
          }
          mapOf("name" to name, "size" to size)
        } else {
          val f = File(src.removePrefix("file://"))
          mapOf("name" to f.name, "size" to f.length().toDouble())
        }
      }
    }

    /**
     * Buyuk dosya kopyalama. Once <dest>.part'a yazar, bitince yeniden adlandirir.
     * onCopyProgress { id, copied, total } olayi en fazla ~5/sn gonderilir.
     */
    AsyncFunction("copyFile") Coroutine { id: String, src: String, destPath: String ->
      withContext(Dispatchers.IO) {
        cancelled[id] = false
        val dest = File(destPath.removePrefix("file://"))
        dest.parentFile?.mkdirs()
        val part = File(dest.absolutePath + ".part")
        var total = -1L
        val input: InputStream = if (src.startsWith("content://")) {
          val uri = Uri.parse(src)
          try {
            context.contentResolver.openAssetFileDescriptor(uri, "r")?.use { total = it.length }
          } catch (_: Exception) {}
          context.contentResolver.openInputStream(uri)
            ?: throw CodedException("ERR_OPEN", "Kaynak dosya acilamadi", null)
        } else {
          val f = File(src.removePrefix("file://"))
          total = f.length()
          FileInputStream(f)
        }
        var copied = 0L
        try {
          input.use { inp ->
            FileOutputStream(part).use { out ->
              val buf = ByteArray(4 * 1024 * 1024)
              var last = 0L
              while (true) {
                if (cancelled[id] == true) throw CodedException("ERR_CANCELLED", "Kopyalama iptal edildi", null)
                val n = inp.read(buf)
                if (n < 0) break
                out.write(buf, 0, n)
                copied += n
                val now = System.currentTimeMillis()
                if (now - last > 200) {
                  last = now
                  sendEvent("onCopyProgress", mapOf("id" to id, "copied" to copied.toDouble(), "total" to total.toDouble()))
                }
              }
              out.fd.sync()
            }
          }
          if (total > 0 && copied != total) {
            throw CodedException("ERR_SHORT", "Kopya eksik: $copied / $total bayt", null)
          }
          if (dest.exists()) dest.delete()
          if (!part.renameTo(dest)) throw CodedException("ERR_RENAME", "Dosya yeniden adlandirilamadi", null)
          sendEvent("onCopyProgress", mapOf("id" to id, "copied" to copied.toDouble(), "total" to copied.toDouble()))
          dest.absolutePath
        } catch (e: Exception) {
          part.delete()
          throw e
        } finally {
          cancelled.remove(id)
        }
      }
    }

    Function("cancelCopy") { id: String ->
      cancelled[id] = true
      null
    }

    Function("deleteFile") { path: String ->
      File(path.removePrefix("file://")).delete()
    }

    /** Fener (kamera flaşı). Kamera izni gerektirmez. Flaş yoksa false döner. */
    Function("setTorch") { on: Boolean ->
      try {
        val cm = context.getSystemService(Context.CAMERA_SERVICE) as android.hardware.camera2.CameraManager
        val id = cm.cameraIdList.firstOrNull { cid ->
          cm.getCameraCharacteristics(cid).get(android.hardware.camera2.CameraCharacteristics.FLASH_INFO_AVAILABLE) == true
        } ?: return@Function false
        cm.setTorchMode(id, on)
        true
      } catch (e: Exception) {
        false
      }
    }

    /** RAM: cihaz toplami/bosu ve uygulamanin PSS'i (MB). */
    Function("memoryStats") {
      val am = context.getSystemService(Context.ACTIVITY_SERVICE) as ActivityManager
      val mi = ActivityManager.MemoryInfo()
      am.getMemoryInfo(mi)
      val dmi = Debug.MemoryInfo()
      Debug.getMemoryInfo(dmi)
      mapOf(
        "totalMB" to mi.totalMem / 1048576.0,
        "availMB" to mi.availMem / 1048576.0,
        "lowMemory" to mi.lowMemory,
        "appPssMB" to dmi.totalPss / 1024.0,
        "nativeHeapMB" to Debug.getNativeHeapAllocatedSize() / 1048576.0
      )
    }
  }
}
