package expo.modules.safrename

import android.net.Uri
import android.provider.DocumentsContract
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.FileNotFoundException

class SafRenameModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("SafRename")

    // Renames a file or folder in a Storage Access Framework tree and returns its new content:// URI.
    AsyncFunction("renameDocument") { uri: String, newName: String ->
      val context = appContext.reactContext ?: throw Exception("React context is not available.")
      try {
        DocumentsContract.renameDocument(context.contentResolver, Uri.parse(uri), newName)?.toString()
          ?: throw Exception("The storage provider did not return the renamed item.")
      } catch (error: FileNotFoundException) {
        throw Exception("The item could not be found: ${error.message}")
      }
    }

    // Moves a file or folder from one folder to another in a Storage Access Framework tree
    // and returns its new content:// URI.
    AsyncFunction("moveDocument") { uri: String, sourceParentUri: String, targetParentUri: String ->
      val context = appContext.reactContext ?: throw Exception("React context is not available.")
      try {
        DocumentsContract.moveDocument(
          context.contentResolver,
          documentUri(uri),
          documentUri(sourceParentUri),
          documentUri(targetParentUri)
        )?.toString() ?: throw Exception("The storage provider did not return the moved item.")
      } catch (error: FileNotFoundException) {
        throw Exception("The item could not be found: ${error.message}")
      }
    }
  }

  // Tree URIs of a whole tree (such as a picked folder, optionally with an empty "document/" suffix)
  // must be turned into their root document URI.
  private fun documentUri(uriString: String): Uri {
    val uri = Uri.parse(uriString)
    val segments = uri.pathSegments
    val isTreeRoot = segments.getOrNull(0) == "tree" &&
      (segments.size == 2 || (segments.size == 3 && segments[2] == "document"))
    return if (isTreeRoot) {
      DocumentsContract.buildDocumentUriUsingTree(uri, DocumentsContract.getTreeDocumentId(uri))
    } else {
      uri
    }
  }
}
