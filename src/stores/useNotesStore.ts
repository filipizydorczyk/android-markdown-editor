import AsyncStorage from "@react-native-async-storage/async-storage";
import { Directory as FileSystemDirectory, File as FileSystemFile } from "expo-file-system";
import { create } from "zustand";

import { documentKey, moveItem, originalParentUri, renameItem } from "../services/filesystem";
import { parseCachedTree, serializeCachedTree } from "../utils/noteTreeCache";
import type { Directory, Entry, Note } from "../utils/notes";
import {
  addEntryToDirectory,
  applyScannedDirectories,
  findEntry,
  findFolderPath,
  findNote,
  findParentPath,
  isDirectory,
  NOTE_FILE_PATTERN,
  removeEntryFromTree,
  scanEntries,
  updateNoteInTree,
  validateName,
} from "../utils/notes";
import { useSettingsStore } from "./useSettingsStore";
import { useTrashStore, type TrashNote } from "./useTrashStore";

export type NotesStatus = "idle" | "loading" | "ready" | "error";

type NotesState = {
  /** Tree of the configured home directory. Null when no directory is configured or it failed to load. */
  root: Directory | null;
  status: NotesStatus;
  error: string | null;
  /** True while a refresh is reading the directory, including after the tree has loaded. */
  isUpdating: boolean;
  /** False until a complete filesystem scan succeeds. */
  isTreeVerified: boolean;
  /** Changes only when a complete tree or a local filesystem change needs indexing. */
  indexRevision: number;
  refresh: () => Promise<void>;
  /** Creates a note with optional initial content and resolves with the new note's id. */
  createNote: (directoryId: string, name: string, content?: string) => Promise<string>;
  restoreNote: (note: TrashNote) => Promise<string>;
  /** Creates an empty folder inside the given directory and resolves with the new folder's id. */
  createDirectory: (parentId: string, name: string) => Promise<string>;
  /**
   * Renames a note or folder on the filesystem, then refreshes the state.
   * Notes keep their extension unless the new name includes one. Resolves with the new id.
   * Errors are thrown to the caller.
   */
  editName: (entryId: string, name: string) => Promise<string>;

  /**
   * Writes the full markdown content of a note to its file and updates the note in state.
   * Errors are thrown to the caller.
   */
  saveNote: (noteId: string, content: string) => Promise<void>;

  /**
   * Saves notes to trash, deletes the entry from the filesystem and state, then refreshes in the background.
   * State is only changed once the filesystem delete succeeds; errors are thrown to the caller.
   * `onDeleted` runs after the filesystem delete succeeds and before state is changed.
   */
  deleteEntry: (entryId: string, onDeleted?: () => void) => Promise<void>;

  /**
   * Moves the given entries into the folder with id `destinationId` (a folder id from the home tree),
   * then refreshes the state. Entries already in the destination are left in place.
   * Resolves with the ids of the folders from the home directory down to the destination (empty for the
   * home directory). Errors are thrown to the caller.
   */
  moveEntries: (entryIds: string[], destinationId: string) => Promise<string[]>;
};

let latestRefreshId = 0;
const TREE_CACHE_KEY = "notes-tree-v1";
let cacheWriteQueue: Promise<void> = Promise.resolve();

async function collectTrashNotes(item: FileSystemDirectory | FileSystemFile, parentUrl: string): Promise<Omit<TrashNote, "expiry">[]> {
  if (item instanceof FileSystemDirectory) {
    const notes: Omit<TrashNote, "expiry">[] = [];
    for (const child of item.list()) {
      notes.push(...await collectTrashNotes(child, item.uri));
    }
    return notes;
  }
  if (!NOTE_FILE_PATTERN.test(item.name)) {
    return [];
  }
  return [{ filename: item.name, url: item.uri, content: await item.text(), parentUrl }];
}

export const useNotesStore = create<NotesState>()((set, get) => ({
  root: null,
  status: "idle",
  error: null,
  isUpdating: false,
  isTreeVerified: false,
  indexRevision: 0,

  deleteEntry: async (entryId, onDeleted) => {
    const { root } = get();
    const entry = root ? findEntry(root.children, entryId) : undefined;
    if (!root || !entry) {
      throw new Error("This note could not be found.");
    }

    const item = isDirectory(entry) ? new FileSystemDirectory(entryId) : new FileSystemFile(entryId);
    const parentPath = findParentPath(root.children, entryId) ?? [];
    const parentUrl = parentPath[parentPath.length - 1] ?? root.id;
    const notes = await collectTrashNotes(item, parentUrl);
    if (notes.length > 0) {
      await useTrashStore.getState().addNotes(notes);
    }
    try {
      item.delete();
    } catch (error) {
      if (notes.length > 0) {
        throw new Error(`Could not delete the item. A copy of its notes was saved to trash. ${error instanceof Error ? error.message : String(error)}`);
      }
      throw error;
    }
    onDeleted?.();
    set((state) => ({
      root: state.root && removeEntryFromTree(state.root, entryId),
      indexRevision: state.indexRevision + 1,
    }));
    void get().refresh();
  },

  moveEntries: async (entryIds, destinationId) => {
    const { root } = get();
    if (!root) {
      throw new Error("No notes directory selected.");
    }
    const entries = entryIds.map((id) => findEntry(root.children, id)).filter((entry): entry is Entry => entry !== undefined);

    const destinationKey = documentKey(destinationId);
    const destinationPath = findFolderPath(root, destinationKey);
    if (!destinationPath) {
      throw new Error("Choose a folder inside the notes directory.");
    }
    const destinationAndAncestors = new Set([root.id, ...destinationPath].map(documentKey));
    if (entries.some((entry) => isDirectory(entry) && destinationAndAncestors.has(documentKey(entry.id)))) {
      throw new Error("A folder cannot be moved into itself.");
    }

    try {
      for (const entry of entries) {
        const item = isDirectory(entry) ? new FileSystemDirectory(entry.id) : new FileSystemFile(entry.id);
        // Taken from the tree rather than expo-file-system's `parentDirectory`, which isn't a usable folder URI for SAF entries.
        const parentPath = findParentPath(root.children, entry.id) ?? [];
        const sourceParentId = parentPath[parentPath.length - 1] ?? root.id;
        if (documentKey(sourceParentId) === destinationKey) {
          continue;
        }
        await moveItem(item, sourceParentId, destinationId);
      }
    } finally {
      await get().refresh();
    }

    const refreshedRoot = get().root;
    return refreshedRoot ? (findFolderPath(refreshedRoot, destinationKey) ?? []) : destinationPath;
  },

  restoreNote: async (note) => {
    if (note.expiry <= Date.now()) {
      throw new Error("This note has expired and can no longer be restored.");
    }
    const directoryId = note.parentUrl ?? originalParentUri(note.url);
    if (!new FileSystemDirectory(directoryId).exists) {
      throw new Error("The original folder is missing or cannot be accessed. The note is still in trash.");
    }
    const id = await get().createNote(directoryId, note.filename, note.content);
    await get().refresh();
    return id;
  },

  createNote: async (directoryId, name, content = "") => {
    const title = validateName(name);

    const fileName = NOTE_FILE_PATTERN.test(title) ? title : `${title}.md`;
    const directory = new FileSystemDirectory(directoryId);
    if (directory.list().some((item) => item.name === fileName)) {
      throw new Error(`A note named "${fileName}" already exists.`);
    }
    const file = directory.createFile(fileName, "text/markdown");
    try {
      await file.write(content);
    } catch (error) {
      try {
        file.delete();
      } catch (cleanupError) {
        throw new Error(`Could not write the note: ${String(error)}. Could not remove the incomplete file: ${String(cleanupError)}`);
      }
      throw error;
    }
    const note: Note = {
      id: file.uri,
      title: fileName.replace(NOTE_FILE_PATTERN, ""),
      updatedAt: new Date().toISOString(),
    };
    set((state) => ({
      root: state.root && addEntryToDirectory(state.root, directoryId, note),
      indexRevision: state.indexRevision + 1,
    }));
    return file.uri;
  },

  createDirectory: async (parentId, name) => {
    const title = validateName(name);

    const parent = new FileSystemDirectory(parentId);
    if (parent.list().some((item) => item.name === title)) {
      throw new Error(`A folder named "${title}" already exists.`);
    }
    const directory = parent.createDirectory(title);
    const folder: Directory = { id: directory.uri, name: title, children: [] };
    set((state) => ({
      root: state.root && addEntryToDirectory(state.root, parentId, folder),
      indexRevision: state.indexRevision + 1,
    }));
    return directory.uri;
  },

  editName: async (entryId, name) => {
    const { root } = get();
    const entry = root ? findEntry(root.children, entryId) : undefined;
    if (!entry) {
      throw new Error("This note could not be found.");
    }
    const title = validateName(name);

    const item = isDirectory(entry) ? new FileSystemDirectory(entryId) : new FileSystemFile(entryId);
    const newName = isDirectory(entry) ? title : NOTE_FILE_PATTERN.test(title) ? title : `${title}${NOTE_FILE_PATTERN.exec(item.name)?.[0] ?? ".md"}`;
    if (newName === item.name) {
      return entryId;
    }

    const parent = item.parentDirectory;
    if (parent.list().some((sibling) => sibling.name === newName)) {
      throw new Error(`"${newName}" already exists in this folder.`);
    }
    const newId = await renameItem(item, newName);
    await get().refresh();
    return newId;
  },

  saveNote: async (noteId, content) => {
    const { root } = get();
    const note = root ? findNote(root.children, noteId) : undefined;
    if (!note) {
      throw new Error("This note could not be found.");
    }

    await new FileSystemFile(noteId).write(content);
    const updatedAt = new Date().toISOString();
    set((state) => ({
      root: state.root && updateNoteInTree(state.root, noteId, { updatedAt }),
      indexRevision: state.indexRevision + 1,
    }));
  },

  refresh: async () => {
    const { settings, isLoaded } = useSettingsStore.getState();
    if (!isLoaded) {
      return;
    }

    const requestId = ++latestRefreshId;
    const homeDirectory = settings.homeDirectory;
    if (!homeDirectory) {
      set({ root: null, status: "idle", error: null, isUpdating: false, isTreeVerified: false });
      cacheWriteQueue = cacheWriteQueue.then(async () => {
        if (requestId === latestRefreshId) await AsyncStorage.removeItem(TREE_CACHE_KEY);
      }).catch((error: unknown) => {
        console.error("Could not clear the cached notes tree", error);
      });
      return;
    }

    const currentRoot = get().root;
    const sameRoot = currentRoot?.id === homeDirectory.uri;
    set({
      root: sameRoot && currentRoot ? currentRoot : null,
      isTreeVerified: false,
      status: "loading",
      error: null,
      isUpdating: true,
    });
    let startingRevision = get().indexRevision;
    try {
      if (!sameRoot) {
        try {
          const cached = await AsyncStorage.getItem(TREE_CACHE_KEY);
          const root = cached ? parseCachedTree(cached, homeDirectory.uri) : null;
          if (root && requestId === latestRefreshId) {
            set({ root, status: "ready" });
          }
        } catch (error) {
          console.error("Could not load the cached notes tree", error);
        }
      }
      if (requestId !== latestRefreshId) return;
      if (!get().root) {
        set({ root: { id: homeDirectory.uri, name: homeDirectory.name, children: [] } });
      }
      startingRevision = get().indexRevision;
      await scanEntries(
        homeDirectory.uri,
        (updates) => {
          if (requestId !== latestRefreshId || get().indexRevision !== startingRevision) return;
          set((state) => ({
            root: state.root && applyScannedDirectories(state.root, updates),
            status: "ready",
          }));
        },
        () => requestId !== latestRefreshId || get().indexRevision !== startingRevision,
      );
      // Ignore results from a refresh that was superseded while reading.
      if (requestId === latestRefreshId) {
        if (get().indexRevision !== startingRevision) {
          await get().refresh();
          return;
        }
        const root = get().root;
        if (!root) throw new Error("The notes tree is unavailable.");
        set((state) => ({
          root,
          status: "ready",
          isUpdating: false,
          isTreeVerified: true,
          indexRevision: state.indexRevision + 1,
        }));
        const write = cacheWriteQueue.then(async () => {
          if (requestId === latestRefreshId) {
            await AsyncStorage.setItem(TREE_CACHE_KEY, serializeCachedTree(root));
          }
        });
        cacheWriteQueue = write.catch((error: unknown) => {
          console.error("Could not save the cached notes tree", error);
        });
      }
    } catch (error) {
      if (requestId === latestRefreshId) {
        if (get().indexRevision !== startingRevision) {
          await get().refresh();
          return;
        }
        set({
          status: "error",
          error: error instanceof Error ? error.message : String(error),
          isUpdating: false,
        });
      }
    }
  },
}));

useSettingsStore.subscribe((state, previous) => {
  if (state.isLoaded !== previous.isLoaded || state.settings.homeDirectory !== previous.settings.homeDirectory) {
    void useNotesStore.getState().refresh();
  }
});
