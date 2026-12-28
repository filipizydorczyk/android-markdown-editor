import { Directory as FileSystemDirectory, File as FileSystemFile } from "expo-file-system";

import { SafRename } from "../../modules/saf-rename";

/**
 * Renames a file or folder and returns its new id. Storage Access Framework (`content://`)
 * entries can't be renamed through expo-file-system, so they use the native module.
 */
export async function renameItem(item: FileSystemDirectory | FileSystemFile, newName: string): Promise<string> {
  if (!item.uri.startsWith("content://")) {
    item.rename(newName);
    return item.uri;
  }
  if (!SafRename) {
    throw new Error("Renaming is not supported on this storage location.");
  }
  return SafRename.renameDocument(item.uri, newName);
}

/**
 * Moves a file or folder into the target folder. Storage Access Framework (`content://`) entries
 * use the native module because expo-file-system's SAF move mis-targets folder destinations.
 */
export async function moveItem(item: FileSystemDirectory | FileSystemFile, sourceParentUri: string, targetUri: string): Promise<void> {
  if (!item.uri.startsWith("content://")) {
    item.move(new FileSystemDirectory(targetUri));
    return;
  }
  if (typeof SafRename?.moveDocument !== "function") {
    throw new Error('Moving needs a rebuilt app. Run "npx expo run:android" and try again.');
  }
  await SafRename.moveDocument(item.uri, sourceParentUri, targetUri);
}

/**
 * Normalises a SAF tree or document URI to `<authority>|<documentId>`, so the picked folder's tree URI
 * matches the document URIs that the directory listing produces.
 */
export function documentKey(uri: string): string {
  const match = /^(.*?)\/tree\/([^/?#]+)(?:\/document\/([^/?#]+))?/.exec(uri);
  return match ? `${match[1]}|${match[3] ?? match[2]}` : uri;
}

/** Compatibility for trash saved before parent folder URIs were recorded. */
export function originalParentUri(uri: string): string {
  if (!uri.startsWith("content://")) {
    return new FileSystemFile(uri).parentDirectory.uri;
  }
  // Only ExternalStorageProvider defines document ids as volume-relative paths.
  const match = /^(content:\/\/com\.android\.externalstorage\.documents\/tree\/[^/?#]+)\/document\/([^/?#]+)$/.exec(uri);
  if (match) {
    const documentId = decodeURIComponent(match[2]);
    const separator = documentId.lastIndexOf("/");
    const volumeSeparator = documentId.indexOf(":");
    const parentId = separator >= 0
      ? documentId.slice(0, separator)
      : volumeSeparator >= 0 ? documentId.slice(0, volumeSeparator + 1) : null;
    if (parentId !== null) {
      return `${match[1]}/document/${encodeURIComponent(parentId)}`;
    }
  }
  throw new Error("The original folder was not recorded for this note and cannot be determined.");
}
