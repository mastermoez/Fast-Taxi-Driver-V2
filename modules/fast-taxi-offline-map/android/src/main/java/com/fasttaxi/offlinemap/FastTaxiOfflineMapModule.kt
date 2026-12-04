package com.fasttaxi.offlinemap

import android.database.sqlite.SQLiteDatabase
import android.net.Uri
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedReader
import java.io.File
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.atomic.AtomicBoolean

private object OfflineTileServer {
  private var server: ServerSocket? = null
  private var database: SQLiteDatabase? = null
  private var worker: Thread? = null
  private val running = AtomicBoolean(false)

  @Synchronized
  fun start(file: File): String {
    if (running.get() && server != null && database != null) {
      return "http://127.0.0.1:${server!!.localPort}"
    }

    val db = SQLiteDatabase.openDatabase(
      file.absolutePath,
      null,
      SQLiteDatabase.OPEN_READONLY
    )

    val check = db.rawQuery("SELECT 1 FROM tiles LIMIT 1", null)
    val valid = try {
      check.moveToFirst()
    } finally {
      check.close()
    }

    if (!valid) {
      db.close()
      throw IllegalStateException("MBTiles တွင် map tiles မရှိပါ")
    }

    val socket = ServerSocket(
      0,
      50,
      InetAddress.getByName("127.0.0.1")
    )

    database = db
    server = socket
    running.set(true)

    worker = Thread {
      while (running.get()) {
        try {
          val client = socket.accept()
          Thread {
            handle(client)
          }.start()
        } catch (_: Exception) {
          if (running.get()) {
            running.set(false)
          }
        }
      }
    }.apply {
      name = "FastTaxiOfflineTileServer"
      isDaemon = true
      start()
    }

    return "http://127.0.0.1:${socket.localPort}"
  }

  private fun handle(client: Socket) {
    client.use { connection ->
      try {
        connection.soTimeout = 10000

        val reader = BufferedReader(
          InputStreamReader(connection.getInputStream())
        )

        val request = reader.readLine() ?: return
        while (true) {
          val header = reader.readLine() ?: break
          if (header.isEmpty()) break
        }

        val parts = request.split(" ")
        if (parts.size < 2) {
          respond(connection, 400, "Bad Request", ByteArray(0))
          return
        }

        val path = parts[1].substringBefore("?")
        val match = Regex("^/(\\d+)/(\\d+)/(\\d+)\\.pbf$").matchEntire(path)

        if (match == null) {
          respond(connection, 404, "Not Found", ByteArray(0))
          return
        }

        val z = match.groupValues[1].toInt()
        val x = match.groupValues[2].toInt()
        val xyzY = match.groupValues[3].toInt()

        if (z !in 0..22) {
          respond(connection, 400, "Bad Request", ByteArray(0))
          return
        }

        val limit = 1 shl z
        if (x !in 0 until limit || xyzY !in 0 until limit) {
          respond(connection, 404, "Not Found", ByteArray(0))
          return
        }

        // MBTiles stores tile rows in TMS order, not XYZ order.
        val tmsY = limit - 1 - xyzY
        val db = database ?: throw IllegalStateException("Database မဖွင့်ထားပါ")

        val tile = synchronized(db) {
          val cursor = db.rawQuery(
            "SELECT tile_data FROM tiles WHERE zoom_level=? AND tile_column=? AND tile_row=? LIMIT 1",
            arrayOf(z.toString(), x.toString(), tmsY.toString())
          )
          try {
            if (cursor.moveToFirst()) cursor.getBlob(0) else null
          } finally {
            cursor.close()
          }
        }

        if (tile == null) {
          respond(connection, 404, "Not Found", ByteArray(0))
        } else {
          respond(connection, 200, "OK", tile, true)
        }
      } catch (_: Exception) {
        try {
          respond(connection, 500, "Internal Server Error", ByteArray(0))
        } catch (_: Exception) {
        }
      }
    }
  }

  private fun respond(
    socket: Socket,
    status: Int,
    message: String,
    body: ByteArray,
    gzip: Boolean = false
  ) {
    val output = socket.getOutputStream()
    val headers = buildString {
      append("HTTP/1.1 $status $message\r\n")
      append("Content-Type: application/x-protobuf\r\n")
      append("Content-Length: ${body.size}\r\n")
      if (gzip) append("Content-Encoding: gzip\r\n")
      append("Access-Control-Allow-Origin: *\r\n")
      append("Connection: close\r\n")
      append("\r\n")
    }

    output.write(headers.toByteArray(Charsets.US_ASCII))
    output.write(body)
    output.flush()
  }
}

class FastTaxiOfflineMapModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("FastTaxiOfflineMap")

    Function("getStatus") {
      return@Function "Fast Taxi Offline Map Module OK"
    }

    AsyncFunction("startBundled") {
      withContext(Dispatchers.IO) {
        val context = appContext.reactContext
          ?: throw IllegalStateException("Android Context မရရှိပါ")

        val destination = File(context.filesDir, "myanmar-shortbread.mbtiles")
        val minimumSize = 700L * 1024L * 1024L

        if (!destination.exists() || destination.length() < minimumSize) {
          val temporary = File(context.filesDir, "myanmar-shortbread.mbtiles.tmp")
          temporary.delete()

          try {
            context.assets.open("myanmar-shortbread.mbtiles").use { input ->
              temporary.outputStream().buffered().use { output ->
                input.copyTo(output, 1024 * 1024)
              }
            }

            if (!temporary.exists() || temporary.length() < minimumSize) {
              throw IllegalStateException("APK ထဲက Myanmar MBTiles ဖိုင် မပြည့်စုံပါ")
            }

            if (destination.exists()) destination.delete()
            if (!temporary.renameTo(destination)) {
              throw IllegalStateException("Offline Map ဖိုင်ကို သိမ်းဆည်းမရပါ")
            }
          } catch (error: Exception) {
            temporary.delete()
            throw error
          }
        }

        if (!destination.exists() || destination.length() < minimumSize) {
          throw IllegalStateException("Myanmar Offline Map ဖိုင် မပြည့်စုံပါ")
        }

        val baseUrl = OfflineTileServer.start(destination)
        mapOf(
          "url" to baseUrl,
          "tileTemplate" to "$baseUrl/{z}/{x}/{y}.pbf",
          "fileSize" to destination.length(),
          "message" to "Myanmar Offline Map အဆင်သင့်ဖြစ်ပါပြီ"
        )
      }
    }

    AsyncFunction("importAndStart") { uriString: String ->
      withContext(Dispatchers.IO) {
        val context = appContext.reactContext
          ?: throw IllegalStateException("Android Context မရရှိပါ")

        val sourceUri = Uri.parse(uriString)
        val destination = File(context.filesDir, "myanmar-shortbread.mbtiles")

        context.contentResolver.openInputStream(sourceUri).use { input ->
          if (input == null) {
            throw IllegalStateException("ရွေးထားတဲ့ MBTiles ဖိုင်ကို ဖတ်မရပါ")
          }

          destination.outputStream().use { output ->
            input.copyTo(output, 1024 * 1024)
          }
        }

        if (!destination.exists() || destination.length() < 1024 * 1024) {
          destination.delete()
          throw IllegalStateException("MBTiles ဖိုင် မပြည့်စုံပါ")
        }

        val baseUrl = OfflineTileServer.start(destination)

        mapOf(
          "url" to baseUrl,
          "tileTemplate" to "$baseUrl/{z}/{x}/{y}.pbf",
          "fileSize" to destination.length(),
          "message" to "Myanmar Offline Map အဆင်သင့်ဖြစ်ပါပြီ"
        )
      }
    }
  }
}
