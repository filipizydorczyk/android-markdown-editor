package expo.modules.vaulttree

import android.content.Context
import android.net.Uri
import android.os.SystemClock
import android.util.Log
import androidx.sqlite.SQLiteConnection
import androidx.sqlite.driver.bundled.BundledSQLiteDriver
import androidx.work.CoroutineWorker
import androidx.work.BackoffPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkInfo
import androidx.work.WorkerParameters
import androidx.work.workDataOf
import java.io.File
import java.io.IOException
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withContext

private const val WORK_NAME = "vault-search-index"
private const val GENERATION = "generation"
private val NOTE_PATTERN = Regex("\\.(md|markdown|txt)$", RegexOption.IGNORE_CASE)

private fun SQLiteConnection.execute(sql: String, vararg args: String) {
  prepare(sql).use { statement ->
    args.forEachIndexed { index, value -> statement.bindText(index + 1, value) }
    statement.step()
  }
}

private fun <T> SQLiteConnection.transaction(immediate: Boolean = true, block: () -> T): T {
  execute(if (immediate) "BEGIN IMMEDIATE" else "BEGIN")
  try {
    val result = block()
    execute("COMMIT")
    return result
  } catch (error: Throwable) {
    execute("ROLLBACK")
    throw error
  }
}

private fun openIndex(context: Context): SQLiteConnection {
  val directory = File(context.filesDir, "SQLite")
  if (!directory.exists() && !directory.mkdirs() && !directory.isDirectory) {
    throw IOException("Could not create the search database directory.")
  }
  val database = BundledSQLiteDriver().open(File(directory, "notes-search.db").absolutePath)
  try {
    database.execute("PRAGMA busy_timeout = 10000")
    database.execute("CREATE VIRTUAL TABLE IF NOT EXISTS notes_index USING fts5(id UNINDEXED, title, content)")
    database.execute("CREATE TABLE IF NOT EXISTS notes_index_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL)")
    database.execute("CREATE TABLE IF NOT EXISTS search_index_lookup (id TEXT PRIMARY KEY, note_rowid INTEGER NOT NULL)")
    database.execute(
      """CREATE TABLE IF NOT EXISTS search_index_job (
        id INTEGER PRIMARY KEY CHECK (id = 1), root TEXT NOT NULL, generation TEXT NOT NULL,
        status TEXT NOT NULL, processed INTEGER NOT NULL DEFAULT 0, error TEXT
      )"""
    )
    database.execute(
      """CREATE TABLE IF NOT EXISTS search_index_queue (
        sequence INTEGER PRIMARY KEY AUTOINCREMENT, generation TEXT NOT NULL, uri TEXT NOT NULL,
        name TEXT NOT NULL, is_directory INTEGER NOT NULL, processed INTEGER NOT NULL DEFAULT 0,
        UNIQUE(generation, uri)
      )"""
    )
    database.execute(
      "CREATE INDEX IF NOT EXISTS search_index_pending ON search_index_queue (generation, processed, sequence)"
    )
    return database
  } catch (error: Exception) {
    database.close()
    throw error
  }
}

private data class IndexJob(
  val root: String,
  val generation: String,
  val status: String,
  val processed: Long,
  val error: String?
)

private fun SQLiteConnection.job(): IndexJob? =
  prepare("SELECT root, generation, status, processed, error FROM search_index_job WHERE id = 1").use {
    if (!it.step()) null else IndexJob(
      it.getText(0), it.getText(1), it.getText(2), it.getLong(3),
      if (it.isNull(4)) null else it.getText(4)
    )
  }

private fun SQLiteConnection.owner(): String? =
  prepare("SELECT value FROM notes_index_meta WHERE key = 'root'").use {
    if (it.step()) it.getText(0) else null
  }

internal object SearchIndexManager {
  @Synchronized
  fun schedule(context: Context, root: String, force: Boolean) {
    val (generation, replace) = openIndex(context).use { database ->
      database.transaction {
        val current = database.job()
        if (!force && current?.root == root && current.status in listOf("queued", "running", "failed")) {
          if (current.status == "failed") {
            database.execute("UPDATE search_index_job SET status = 'queued', error = NULL WHERE id = 1")
          }
          current.generation to false
        } else {
          val generation = UUID.randomUUID().toString()
          val lookupVersion = database.prepare("SELECT value FROM notes_index_meta WHERE key = 'lookup_version'").use {
            if (it.step()) it.getText(0) else null
          }
          if (lookupVersion != "1") {
            database.execute("DELETE FROM search_index_lookup")
            database.execute("INSERT OR REPLACE INTO search_index_lookup (id, note_rowid) SELECT id, rowid FROM notes_index")
            database.execute("INSERT OR REPLACE INTO notes_index_meta (key, value) VALUES ('lookup_version', '1')")
          }
          if (database.owner() != root) {
            database.execute("DELETE FROM notes_index")
            database.execute("DELETE FROM search_index_lookup")
            database.execute("INSERT OR REPLACE INTO notes_index_meta (key, value) VALUES ('root', ?)", root)
          }
          database.execute("DELETE FROM search_index_queue")
          database.execute(
            "INSERT OR REPLACE INTO search_index_job (id, root, generation, status, processed, error) VALUES (1, ?, ?, 'queued', 0, NULL)",
            root, generation
          )
          database.execute(
            "INSERT INTO search_index_queue (generation, uri, name, is_directory) VALUES (?, ?, '', 1)",
            generation, root
          )
          generation to true
        }
      }
    }
    val work = OneTimeWorkRequestBuilder<SearchIndexWorker>()
      .setInputData(workDataOf(GENERATION to generation))
      .addTag("generation:$generation")
      .setBackoffCriteria(BackoffPolicy.LINEAR, 10, TimeUnit.SECONDS)
      .build()
    WorkManager.getInstance(context).enqueueUniqueWork(
      WORK_NAME, if (replace) ExistingWorkPolicy.REPLACE else ExistingWorkPolicy.KEEP, work
    ).result.get()
  }

  @Synchronized
  fun cancel(context: Context, clear: Boolean) {
    openIndex(context).use { database ->
      database.transaction {
        database.execute(
          "UPDATE search_index_job SET generation = ?, status = 'idle', error = NULL WHERE id = 1",
          UUID.randomUUID().toString()
        )
        database.execute("DELETE FROM search_index_queue")
        if (clear) {
          database.execute("DELETE FROM notes_index")
          database.execute("DELETE FROM search_index_lookup")
          database.execute("DELETE FROM notes_index_meta")
          database.execute("DELETE FROM search_index_job")
        }
      }
    }
    WorkManager.getInstance(context).cancelUniqueWork(WORK_NAME).result.get()
    if (clear) openIndex(context).use { it.execute("VACUUM") }
  }

  fun status(context: Context): Map<String, Any?> = openIndex(context).use { database ->
    val job = database.job()
    val works = job?.let { current ->
      WorkManager.getInstance(context).getWorkInfosForUniqueWork(WORK_NAME).get()
        .filter { it.tags.contains("generation:${current.generation}") }
    } ?: emptyList()
    val active = works.firstOrNull { !it.state.isFinished }
    val failedWork = works.lastOrNull { it.state == WorkInfo.State.FAILED }
    val failed = active == null && job?.status != "ready" && failedWork != null
    val queued = active?.state == WorkInfo.State.ENQUEUED && job?.status == "running"
    mapOf(
      "root" to job?.root, "generation" to job?.generation,
      "status" to if (failed) "failed" else if (queued) "queued" else (job?.status ?: "idle"),
      "processed" to (job?.processed ?: 0L),
      "error" to if (failed) (job?.error ?: failedWork?.outputData?.getString("error") ?: "Background indexing failed.") else job?.error
    )
  }

  fun previews(context: Context, root: String): List<Map<String, String>> = openIndex(context).use { database ->
    database.transaction(immediate = false) {
      if (database.owner() != root) return@transaction emptyList()
      database.prepare("SELECT id, substr(content, 1, 1000) FROM notes_index").use { statement ->
        val result = mutableListOf<Map<String, String>>()
        while (statement.step()) {
          result.add(mapOf("id" to statement.getText(0), "preview" to statement.getText(1)))
        }
        result
      }
    }
  }

  fun previewChanges(context: Context, root: String, generation: String, after: Long): List<Map<String, Any>> =
    openIndex(context).use { database ->
      database.transaction(immediate = false) {
        if (database.owner() != root || database.job()?.generation != generation) return@transaction emptyList()
        database.prepare(
          """SELECT q.sequence, q.uri, substr(n.content, 1, 1000)
             FROM search_index_queue q
             JOIN search_index_lookup l ON l.id = q.uri
             JOIN notes_index n ON n.rowid = l.note_rowid
             WHERE q.generation = ? AND q.is_directory = 0 AND q.processed = 1 AND q.sequence > ?
             ORDER BY q.sequence"""
        ).use { statement ->
          statement.bindText(1, generation)
          statement.bindLong(2, after)
          val result = mutableListOf<Map<String, Any>>()
          while (statement.step()) {
            result.add(mapOf(
              "sequence" to statement.getLong(0), "id" to statement.getText(1),
              "preview" to statement.getText(2)
            ))
          }
          result
        }
      }
    }

  fun search(context: Context, root: String, query: String): List<Map<String, String>> =
    openIndex(context).use { database ->
      database.transaction(immediate = false) {
        if (database.owner() != root) return@transaction emptyList()
        database.prepare(
          """SELECT id, title, snippet(notes_index, 2, '', '', '...', 24)
             FROM notes_index WHERE notes_index MATCH ? ORDER BY rank, title, id"""
        ).use { statement ->
          statement.bindText(1, query)
          val result = mutableListOf<Map<String, String>>()
          while (statement.step()) {
            result.add(mapOf(
              "id" to statement.getText(0), "name" to statement.getText(1),
              "description" to statement.getText(2), "type" to "note"
            ))
          }
          result
        }
      }
    }

  fun statistics(context: Context): Map<String, Long> = openIndex(context).use { database ->
    database.transaction(immediate = false) {
      val count = database.prepare("SELECT COUNT(*) FROM notes_index").use {
        if (!it.step()) throw IOException("SQLite did not return the indexed file count.")
        it.getLong(0)
      }
      val pages = database.prepare("PRAGMA main.page_count").use {
        if (!it.step()) throw IOException("SQLite did not return the database size.")
        it.getLong(0)
      }
      val pageSize = database.prepare("PRAGMA main.page_size").use {
        if (!it.step()) throw IOException("SQLite did not return the database page size.")
        it.getLong(0)
      }
      mapOf("indexedFileCount" to count, "databaseSizeBytes" to pages * pageSize)
    }
  }

  fun workName(): String = WORK_NAME
}

private data class QueueEntry(val uri: String, val name: String, val isDirectory: Boolean)

class SearchIndexWorker(context: Context, parameters: WorkerParameters) :
  CoroutineWorker(context, parameters) {
  override suspend fun doWork(): Result = withContext(Dispatchers.IO) {
    val generation = inputData.getString(GENERATION) ?: return@withContext Result.failure()
    val startedAt = SystemClock.elapsedRealtime()
    try {
      openIndex(applicationContext).use { database ->
        val current = database.transaction {
          if (database.job()?.generation != generation) false
          else {
            database.execute("UPDATE search_index_job SET status = 'running', error = NULL WHERE id = 1")
            true
          }
        }
        if (!current) return@withContext Result.success()
        while (true) {
          currentCoroutineContext().ensureActive()
          if (SystemClock.elapsedRealtime() - startedAt >= 7 * 60 * 1000) {
            database.transaction {
              if (database.job()?.generation == generation) {
                database.execute("UPDATE search_index_job SET status = 'queued' WHERE id = 1")
              }
            }
            return@withContext Result.retry()
          }
          val next = database.prepare(
            "SELECT uri, name, is_directory FROM search_index_queue WHERE generation = ? AND processed = 0 ORDER BY sequence LIMIT 1"
          ).use {
            it.bindText(1, generation)
            if (it.step()) QueueEntry(it.getText(0), it.getText(1), it.getLong(2) != 0L) else null
          }
          if (next == null) {
            database.transaction {
              if (database.job()?.generation == generation) {
                database.execute(
                  """DELETE FROM notes_index WHERE rowid IN (
                    SELECT note_rowid FROM search_index_lookup WHERE id NOT IN (
                      SELECT uri FROM search_index_queue WHERE generation = ? AND is_directory = 0
                    )
                  )""",
                  generation
                )
                database.execute(
                  "DELETE FROM search_index_lookup WHERE id NOT IN (SELECT uri FROM search_index_queue WHERE generation = ? AND is_directory = 0)",
                  generation
                )
                database.execute("UPDATE search_index_job SET status = 'ready', error = NULL WHERE id = 1")
              }
            }
            return@withContext Result.success()
          }
          if (next.isDirectory) {
            val uri = Uri.parse(next.uri)
            val entries = when (uri.scheme) {
              "content" -> VaultTreeModule.listDocuments(applicationContext.contentResolver, uri, NOTE_PATTERN)
              "file" -> VaultTreeModule.listFiles(uri, NOTE_PATTERN)
              else -> throw IOException("Unsupported directory URI: $uri")
            }
            currentCoroutineContext().ensureActive()
            val committed = database.transaction {
              if (database.job()?.generation != generation) false else {
                for (entry in entries) {
                  database.execute(
                    "INSERT OR IGNORE INTO search_index_queue (generation, uri, name, is_directory) VALUES (?, ?, ?, ?)",
                    generation, entry["uri"] as String, entry["name"] as String,
                    if (entry["isDirectory"] == true) "1" else "0"
                  )
                }
                database.execute("UPDATE search_index_queue SET processed = 1 WHERE generation = ? AND uri = ?", generation, next.uri)
                true
              }
            }
            if (!committed) return@withContext Result.success()
          } else {
            val uri = Uri.parse(next.uri)
            val content = when (uri.scheme) {
              "content" -> applicationContext.contentResolver.openInputStream(uri)
                ?: throw IOException("Could not open note: $uri")
              "file" -> File(uri.path ?: throw IOException("Invalid note URI: $uri")).inputStream()
              else -> throw IOException("Unsupported note URI: $uri")
            }.bufferedReader(Charsets.UTF_8).use { it.readText() }
            currentCoroutineContext().ensureActive()
            val committed = database.transaction {
              if (database.job()?.generation != generation) false else {
                val title = next.name.replace(NOTE_PATTERN, "")
                val unchanged = database.prepare(
                  """SELECT 1 FROM notes_index WHERE rowid = (
                    SELECT note_rowid FROM search_index_lookup WHERE id = ?
                  ) AND title = ? AND content = ?"""
                ).use {
                  it.bindText(1, next.uri)
                  it.bindText(2, title)
                  it.bindText(3, content)
                  it.step()
                }
                if (!unchanged) {
                  database.execute(
                    "DELETE FROM notes_index WHERE rowid = (SELECT note_rowid FROM search_index_lookup WHERE id = ?)",
                    next.uri
                  )
                  database.execute("INSERT INTO notes_index (id, title, content) VALUES (?, ?, ?)", next.uri, title, content)
                  database.execute(
                    "INSERT OR REPLACE INTO search_index_lookup (id, note_rowid) VALUES (?, last_insert_rowid())",
                    next.uri
                  )
                }
                database.execute("UPDATE search_index_queue SET processed = 1 WHERE generation = ? AND uri = ?", generation, next.uri)
                database.execute("UPDATE search_index_job SET processed = processed + 1 WHERE id = 1")
                true
              }
            }
            if (!committed) return@withContext Result.success()
            val processed = database.job()?.processed ?: 0L
            if (processed == 1L || processed % 500L == 0L) {
              setProgress(workDataOf("processed" to processed))
            }
          }
        }
        @Suppress("UNREACHABLE_CODE")
        Result.success()
      }
    } catch (error: CancellationException) {
      throw error
    } catch (error: Exception) {
      if (isStopped) throw CancellationException("Search indexing was stopped.")
      try {
        openIndex(applicationContext).use { database ->
          database.transaction {
            if (database.job()?.generation == generation) {
              database.execute(
                "UPDATE search_index_job SET status = 'failed', error = ? WHERE id = 1",
                error.message ?: error.toString()
              )
            }
          }
        }
      } catch (statusError: Exception) {
        Log.e("SearchIndexWorker", "Could not record the indexing failure", statusError)
      }
      Result.failure(workDataOf("error" to (error.message ?: error.toString())))
    }
  }
}
