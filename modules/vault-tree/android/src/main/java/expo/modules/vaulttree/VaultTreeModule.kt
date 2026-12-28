package expo.modules.vaulttree

import android.content.ContentResolver
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.provider.DocumentsContract
import androidx.lifecycle.LiveData
import androidx.lifecycle.Observer
import androidx.work.WorkInfo
import androidx.work.WorkManager
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.io.IOException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext

class VaultTreeModule : Module() {
  private val mainHandler = Handler(Looper.getMainLooper())
  private var workObserver: Observer<List<WorkInfo>>? = null
  private var workLiveData: LiveData<List<WorkInfo>>? = null

  private fun stopObservingWork() {
    mainHandler.post {
      workObserver?.let { workLiveData?.removeObserver(it) }
      workObserver = null
      workLiveData = null
    }
  }

  override fun definition() = ModuleDefinition {
    Name("VaultTree")
    Events("onSearchIndexChanged")

    OnStartObserving("onSearchIndexChanged") {
      mainHandler.post {
        val context = appContext.reactContext ?: return@post
        if (workObserver == null) {
          val observer = Observer<List<WorkInfo>> { sendEvent("onSearchIndexChanged") }
          workObserver = observer
          val liveData = WorkManager.getInstance(context).getWorkInfosForUniqueWorkLiveData(SearchIndexManager.workName())
          workLiveData = liveData
          liveData.observeForever(observer)
        }
      }
    }

    OnStopObserving("onSearchIndexChanged") {
      stopObservingWork()
    }

    OnDestroy {
      stopObservingWork()
    }

    AsyncFunction("scheduleSearchIndex") Coroutine { root: String, force: Boolean ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) { SearchIndexManager.schedule(context, root, force) }
    }

    AsyncFunction("cancelSearchIndex") Coroutine { clear: Boolean ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) { SearchIndexManager.cancel(context, clear) }
    }

    AsyncFunction("searchIndexStatus") Coroutine { ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) { SearchIndexManager.status(context) }
    }

    AsyncFunction("searchIndexPreviews") Coroutine { root: String ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) { SearchIndexManager.previews(context, root) }
    }

    AsyncFunction("searchIndexPreviewChanges") Coroutine { root: String, generation: String, after: Long ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) { SearchIndexManager.previewChanges(context, root, generation, after) }
    }

    AsyncFunction("searchIndexQuery") Coroutine { root: String, query: String ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) { SearchIndexManager.search(context, root, query) }
    }

    AsyncFunction("searchIndexStatistics") Coroutine { ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) { SearchIndexManager.statistics(context) }
    }

    AsyncFunction("listDirectory") Coroutine { uriString: String, notePattern: String ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) {
        val uri = Uri.parse(uriString)
        val noteFile = Regex(notePattern, RegexOption.IGNORE_CASE)
        when (uri.scheme) {
          "content" -> listDocuments(context.contentResolver, uri, noteFile)
          "file" -> listFiles(uri, noteFile)
          else -> throw IOException("Unsupported directory URI: $uri")
        }
      }
    }

    AsyncFunction("resolveFile") Coroutine { rootUri: String, path: List<String> ->
      val context = appContext.reactContext ?: throw IOException("React context is not available.")
      withContext(Dispatchers.IO) {
        if (path.isEmpty()) throw IOException("An image path is required.")
        var uri = Uri.parse(rootUri)
        path.forEachIndexed { index, name ->
          val entries = when (uri.scheme) {
            "content" -> listDocuments(context.contentResolver, uri, null, name)
            "file" -> listFiles(uri, null, name)
            else -> throw IOException("Unsupported directory URI: $uri")
          }
          val entry = if (index < path.lastIndex) entries.firstOrNull()
            else entries.firstOrNull { it["isDirectory"] != true }
          if (index < path.lastIndex) {
            if (entry == null) throw IOException("Folder \"$name\" was not found.")
            if (entry["isDirectory"] != true) throw IOException("\"$name\" is not a folder.")
          } else if (entry == null || entry["isDirectory"] == true) {
            throw IOException("Image \"$name\" was not found.")
          }
          uri = Uri.parse(entry?.get("uri") as String)
        }
        uri.toString()
      }
    }
  }

  companion object {
  internal fun listDocuments(
    resolver: ContentResolver,
    uri: Uri,
    noteFile: Regex?,
    requestedName: String? = null
  ): List<Map<String, Any>> {
    val segments = uri.pathSegments
    if (segments.firstOrNull() != "tree") {
      throw IOException("A Storage Access Framework tree URI is required: $uri")
    }
    val documentId = if (segments.size >= 4 && segments[2] == "document") {
      DocumentsContract.getDocumentId(uri)
    } else {
      DocumentsContract.getTreeDocumentId(uri)
    }
    val children = DocumentsContract.buildChildDocumentsUriUsingTree(uri, documentId)
    val projection = arrayOf(
      DocumentsContract.Document.COLUMN_DOCUMENT_ID,
      DocumentsContract.Document.COLUMN_DISPLAY_NAME,
      DocumentsContract.Document.COLUMN_MIME_TYPE,
      DocumentsContract.Document.COLUMN_LAST_MODIFIED
    )
    val cursor = resolver.query(children, projection, null, null, null)
      ?: throw IOException("The storage provider could not list: $uri")
    return cursor.use {
      val idColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DOCUMENT_ID)
      val nameColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_DISPLAY_NAME)
      val typeColumn = it.getColumnIndexOrThrow(DocumentsContract.Document.COLUMN_MIME_TYPE)
      val modifiedColumn = it.getColumnIndex(DocumentsContract.Document.COLUMN_LAST_MODIFIED)
      val entries = mutableListOf<Map<String, Any>>()
      while (it.moveToNext()) {
        val id = it.getString(idColumn) ?: throw IOException("A document has no ID in $uri")
        val name = it.getString(nameColumn) ?: throw IOException("A document has no name in $uri")
        if (requestedName != null && name != requestedName) continue
        if (noteFile != null && name.startsWith(".")) continue
        val type = it.getString(typeColumn) ?: throw IOException("A document has no type in $uri")
        val isDirectory = type == DocumentsContract.Document.MIME_TYPE_DIR
        if (!isDirectory && noteFile != null && !noteFile.containsMatchIn(name)) continue
        val childUri = DocumentsContract.buildDocumentUriUsingTree(uri, id).toString()
        entries.add(
          mapOf(
            "uri" to if (isDirectory && !childUri.endsWith("/")) "$childUri/" else childUri,
            "name" to name,
            "isDirectory" to isDirectory,
            "lastModified" to if (modifiedColumn < 0 || it.isNull(modifiedColumn)) 0L else it.getLong(modifiedColumn)
          )
        )
      }
      val error = it.extras.getString(DocumentsContract.EXTRA_ERROR)
      if (error != null) throw IOException(error)
      if (it.extras.getBoolean(DocumentsContract.EXTRA_LOADING, false)) {
        throw IOException("The storage provider is still loading: $uri")
      }
      entries
    }
  }

  internal fun listFiles(uri: Uri, noteFile: Regex?, requestedName: String? = null): List<Map<String, Any>> {
    val path = uri.path ?: throw IOException("Invalid directory URI: $uri")
    val directory = File(path)
    val children = directory.listFiles() ?: throw IOException("Could not read directory: $uri")
    return children.filter { file ->
      (requestedName == null || file.name == requestedName) &&
        (noteFile == null || (!file.name.startsWith(".") && (file.isDirectory || noteFile.containsMatchIn(file.name))))
    }.map { file ->
      val isDirectory = file.isDirectory
      val childUri = Uri.fromFile(file).toString()
      mapOf(
        "uri" to if (isDirectory && !childUri.endsWith("/")) "$childUri/" else childUri,
        "name" to file.name,
        "isDirectory" to isDirectory,
        "lastModified" to file.lastModified()
      )
    }
    }
  }
}
