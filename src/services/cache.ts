import AsyncStorage from "@react-native-async-storage/async-storage";

import type { Directory, Entry } from "../model/notes";

const TREE_CACHE_KEY = "notes-tree-v1";
let cacheWriteQueue: Promise<void> = Promise.resolve();

type CachedTree = { version: 1; root: Directory };

function isEntry(value: unknown): value is Entry {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const entry = value as Record<string, unknown>;
  if (typeof entry.id !== "string") return false;
  if ("children" in entry) {
    return typeof entry.name === "string" && Array.isArray(entry.children) && entry.children.every(isEntry);
  }
  return typeof entry.title === "string" && typeof entry.updatedAt === "string"
    && Number.isFinite(Date.parse(entry.updatedAt));
}

export function parseCachedTree(raw: string, rootId: string): Directory | null {
  const value: unknown = JSON.parse(raw);
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error("Saved note tree must be an object.");
  }
  const cache = value as Partial<CachedTree>;
  if (cache.version !== 1 || !isEntry(cache.root) || !("children" in cache.root)) {
    throw new Error("Saved note tree has an unsupported format.");
  }
  return cache.root.id === rootId ? cache.root : null;
}

export function serializeCachedTree(root: Directory): string {
  return JSON.stringify({ version: 1, root });
}

export async function loadCachedTree(rootId: string): Promise<Directory | null> {
  try {
    const cached = await AsyncStorage.getItem(TREE_CACHE_KEY);
    return cached ? parseCachedTree(cached, rootId) : null;
  } catch (error) {
    console.error("Could not load the cached notes tree", error);
    return null;
  }
}

export function writeCachedTree(root: Directory | null, isCurrent: () => boolean): Promise<void> {
  const write = cacheWriteQueue.then(async () => {
    if (!isCurrent()) return;
    if (root) {
      await AsyncStorage.setItem(TREE_CACHE_KEY, serializeCachedTree(root));
    } else {
      await AsyncStorage.removeItem(TREE_CACHE_KEY);
    }
  });
  cacheWriteQueue = write.catch((error: unknown) => {
    console.error(`Could not ${root ? "save" : "clear"} the cached notes tree`, error);
  });
  return cacheWriteQueue;
}
