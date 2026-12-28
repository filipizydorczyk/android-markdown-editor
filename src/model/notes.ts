import { listDirectory } from "../../modules/vault-tree";
import { documentKey } from "../services/filesystem";

export interface Note {
  id: string;
  title: string;
  updatedAt: string;
}

export interface Directory {
  id: string;
  name: string;
  children: Entry[];
}

export type Entry = Note | Directory;

export type NoteMode = "preview" | "edit" | "raw";

export type ContentState =
  | { status: "loading" }
  | { status: "ready" }
  | { status: "error"; message: string };

export const NOTE_FILE_PATTERN = /\.(md|markdown|txt)$/i;

export function isDirectory(entry: Entry): entry is Directory {
  return "children" in entry;
}

export function validateName(name: string): string {
  const title = name.trim();
  if (!title) {
    throw new Error("Enter a name for the note.");
  }
  if (/[\\/]/.test(title) || title.startsWith(".")) {
    throw new Error("Names cannot contain slashes or start with a dot.");
  }
  return title;
}

export function removeEntryFromTree(root: Directory, entryId: string): Directory {
  return {
    ...root,
    children: root.children.filter((child) => child.id !== entryId).map((child: Entry) => (isDirectory(child) ? removeEntryFromTree(child, entryId) : child)),
  };
}

export function updateNoteInTree(root: Directory, noteId: string, changes: Pick<Note, "updatedAt">): Directory {
  return {
    ...root,
    children: root.children.map((child: Entry) => {
      if (isDirectory(child)) {
        return updateNoteInTree(child, noteId, changes);
      }
      return child.id === noteId ? { ...child, ...changes } : child;
    }),
  };
}

export function addEntryToDirectory(root: Directory, directoryId: string, entry: Entry): Directory {
  if (root.id === directoryId) {
    return { ...root, children: [...root.children, entry] };
  }
  return {
    ...root,
    children: root.children.map((child: Entry) => (isDirectory(child) ? addEntryToDirectory(child, directoryId, entry) : child)),
  };
}

export function getAllNotes(entries: Entry[]): Note[] {
  return entries.flatMap((entry) => (isDirectory(entry) ? getAllNotes(entry.children) : [entry]));
}

export function findNote(entries: Entry[], noteId: string): Note | undefined {
  for (const entry of entries) {
    if (isDirectory(entry)) {
      const found = findNote(entry.children, noteId);
      if (found) return found;
    } else if (entry.id === noteId) {
      return entry;
    }
  }
  return undefined;
}

export function findEntry(entries: Entry[], entryId: string): Entry | undefined {
  for (const entry of entries) {
    if (entry.id === entryId) {
      return entry;
    }
    if (isDirectory(entry)) {
      const found = findEntry(entry.children, entryId);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

/** Returns the ids of the folders containing the entry, from the top level down (empty for top-level entries), or undefined if it isn't found. */
export function findParentPath(entries: Entry[], entryId: string, ancestors: string[] = []): string[] | undefined {
  for (const entry of entries) {
    if (entry.id === entryId) {
      return ancestors;
    }
    if (isDirectory(entry)) {
      const found = findParentPath(entry.children, entryId, [...ancestors, entry.id]);
      if (found) {
        return found;
      }
    }
  }
  return undefined;
}

/** Returns the directories from the top level down to the one identified by `path`, stopping at the first unknown id. */
export function getDirectoryTrail(entries: Entry[], path: string[]): Directory[] {
  const trail: Directory[] = [];
  let currentEntries = entries;
  for (const id of path) {
    const directory = currentEntries.find((entry): entry is Directory => isDirectory(entry) && entry.id === id);
    if (!directory) break;
    trail.push(directory);
    currentEntries = directory.children;
  }
  return trail;
}

/** Directories first (by name), then notes (newest first). */
export function sortEntries(entries: Entry[]): Entry[] {
  const directories = entries.filter(isDirectory).sort((a, b) => a.name.localeCompare(b.name));
  const notes = sortNotesByUpdatedAt(entries.filter((entry): entry is Note => !isDirectory(entry)));
  return [...directories, ...notes];
}

export function sortNotesByUpdatedAt(notes: Note[]): Note[] {
  return [...notes].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export function getRecentNotes(notes: Note[], count = 5): Note[] {
  return sortNotesByUpdatedAt(notes).slice(0, count);
}

export function getPinnedNotes(notes: Note[], pinnedUrls: string[]): Note[] {
  const pinned = new Set(pinnedUrls);
  return sortNotesByUpdatedAt(notes.filter((note) => pinned.has(note.id)));
}

export function getNotePreview(content: string, maxLength = 120): string {
  const plain = content
    .replace(/^#+\s*/gm, "")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > maxLength ? `${plain.slice(0, maxLength)}…` : plain;
}

export function formatNoteDate(updatedAt: string): string {
  return new Date(updatedAt).toLocaleDateString();
}

/**
 * Returns the ids of the folders from the root down to the folder with the given key
 * (an empty array for the root itself), or null if no such folder is in the tree.
 */
export function findFolderPath(root: Directory, key: string): string[] | null {
  if (documentKey(root.id) === key) {
    return [];
  }
  const walk = (directory: Directory, path: string[]): string[] | null => {
    for (const child of directory.children) {
      if (!isDirectory(child)) {
        continue;
      }
      const childPath = [...path, child.id];
      if (documentKey(child.id) === key) {
        return childPath;
      }
      const found = walk(child, childPath);
      if (found) {
        return found;
      }
    }
    return null;
  };
  return walk(root, []);
}

export type ScannedDirectory = { path: string[]; entries: Entry[] };

type ScanUpdate = { entries?: Entry[]; children: Map<string, ScanUpdate> };

export function applyScannedDirectories(root: Directory, updates: ScannedDirectory[]): Directory {
  const tree: ScanUpdate = { children: new Map() };
  for (const update of updates) {
    let node = tree;
    for (const id of update.path) {
      let child = node.children.get(id);
      if (!child) {
        child = { children: new Map() };
        node.children.set(id, child);
      }
      node = child;
    }
    node.entries = update.entries;
  }

  const apply = (directory: Directory, node: ScanUpdate): Directory => {
    let children = directory.children;
    if (node.entries) {
      const previous = new Map(directory.children.map((entry) => [entry.id, entry]));
      children = node.entries.map((entry) => {
        const cached = previous.get(entry.id);
        return isDirectory(entry) && cached && isDirectory(cached)
          ? { ...entry, children: cached.children }
          : entry;
      });
    }
    if (node.children.size > 0) {
      children = children.map((entry) => {
        const child = node.children.get(entry.id);
        return child && isDirectory(entry) ? apply(entry, child) : entry;
      });
    }
    return { ...directory, children };
  };
  return apply(root, tree);
}

/** Lists the root first, then its folders in breadth-first order. */
export async function scanEntries(
  rootUri: string,
  onBatch: (updates: ScannedDirectory[]) => void,
  isCancelled: () => boolean,
): Promise<void> {
  const queue: { uri: string; path: string[]; depth: number }[] = [
    { uri: rootUri, path: [], depth: 0 },
  ];
  let batch: ScannedDirectory[] = [];
  let batchStarted = Date.now();
  for (let index = 0; index < queue.length; index += 1) {
    if (isCancelled()) throw new Error("Directory refresh cancelled.");
    const current = queue[index];
    const entries: Entry[] = [];
    const items = await listDirectory(current.uri, NOTE_FILE_PATTERN.source);
    if (isCancelled()) throw new Error("Directory refresh cancelled.");
    for (const item of items) {
      if (item.name.startsWith(".")) continue;
      if (item.isDirectory) {
        entries.push({ id: item.uri, name: item.name, children: [] });
        queue.push({ uri: item.uri, path: [...current.path, item.uri], depth: current.depth + 1 });
      } else if (NOTE_FILE_PATTERN.test(item.name)) {
        entries.push({
          id: item.uri,
          title: item.name.replace(NOTE_FILE_PATTERN, ""),
          updatedAt: new Date(item.lastModified).toISOString(),
        });
      }
    }
    batch.push({ path: current.path, entries });
    const next = queue[index + 1];
    if (!next || next.depth !== current.depth || batch.length >= 32 || Date.now() - batchStarted >= 250) {
      if (isCancelled()) throw new Error("Directory refresh cancelled.");
      onBatch(batch);
      batch = [];
      batchStarted = Date.now();
    }
  }
}
