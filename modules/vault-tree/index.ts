import { requireOptionalNativeModule } from "expo-modules-core";

export type VaultDirectoryEntry = {
  uri: string;
  name: string;
  isDirectory: boolean;
  lastModified: number;
};

export type SearchIndexStatus = {
  root: string | null;
  generation: string | null;
  status: "idle" | "queued" | "running" | "ready" | "failed";
  processed: number;
  error: string | null;
};

type VaultTreeModule = {
  listDirectory: (uri: string, notePattern: string) => Promise<VaultDirectoryEntry[]>;
  resolveFile?: (rootUri: string, path: string[]) => Promise<string>;
  scheduleSearchIndex?: (root: string, force: boolean) => Promise<void>;
  cancelSearchIndex?: (clear: boolean) => Promise<void>;
  searchIndexStatus?: () => Promise<SearchIndexStatus>;
  searchIndexPreviews?: (root: string) => Promise<{ id: string; preview: string }[]>;
  searchIndexPreviewChanges?: (root: string, generation: string, after: number) => Promise<{ id: string; preview: string; sequence: number }[]>;
  searchIndexQuery?: (root: string, query: string) => Promise<{ id: string; type: "note"; name: string; description: string }[]>;
  searchIndexStatistics?: () => Promise<{ indexedFileCount: number; databaseSizeBytes: number }>;
  addListener: (event: string, listener: () => void) => { remove: () => void };
};

const nativeModule = requireOptionalNativeModule<VaultTreeModule>("VaultTree");
let indexOperations: Promise<void> = Promise.resolve();

function queueIndexOperation(operation: () => Promise<void>): Promise<void> {
  const pending = indexOperations.then(operation, operation);
  indexOperations = pending;
  return pending;
}

function requireIndexModule(): VaultTreeModule {
  if (!nativeModule?.scheduleSearchIndex || !nativeModule.cancelSearchIndex || !nativeModule.searchIndexStatus
    || !nativeModule.searchIndexPreviews || !nativeModule.searchIndexPreviewChanges
    || !nativeModule.searchIndexQuery || !nativeModule.searchIndexStatistics) {
    throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
  }
  return nativeModule;
}

export function listDirectory(uri: string, notePattern: string): Promise<VaultDirectoryEntry[]> {
  if (!nativeModule) {
    throw new Error("Background folder scanning is unavailable. Rebuild the Android app.");
  }
  return nativeModule.listDirectory(uri, notePattern);
}

export function resolveFile(rootUri: string, path: string[]): Promise<string> {
  if (!nativeModule?.resolveFile) {
    throw new Error("Background image lookup is unavailable. Rebuild the Android app.");
  }
  return nativeModule.resolveFile(rootUri, path);
}

export function scheduleSearchIndex(root: string, force: boolean): Promise<void> {
  return queueIndexOperation(() => {
    const module = requireIndexModule();
    if (!module.scheduleSearchIndex) throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
    return module.scheduleSearchIndex(root, force);
  });
}

export function cancelSearchIndex(clear: boolean): Promise<void> {
  return queueIndexOperation(() => {
    const module = requireIndexModule();
    if (!module.cancelSearchIndex) throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
    return module.cancelSearchIndex(clear);
  });
}

export function getSearchIndexStatus(): Promise<SearchIndexStatus> {
  const module = requireIndexModule();
  if (!module.searchIndexStatus) throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
  return module.searchIndexStatus();
}

export function getSearchIndexPreviews(root: string): Promise<{ id: string; preview: string }[]> {
  const module = requireIndexModule();
  if (!module.searchIndexPreviews) throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
  return module.searchIndexPreviews(root);
}

export function getSearchIndexPreviewChanges(root: string, generation: string, after: number): Promise<{ id: string; preview: string; sequence: number }[]> {
  const module = requireIndexModule();
  if (!module.searchIndexPreviewChanges) throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
  return module.searchIndexPreviewChanges(root, generation, after);
}

export function querySearchIndex(root: string, query: string): Promise<{ id: string; type: "note"; name: string; description: string }[]> {
  const module = requireIndexModule();
  if (!module.searchIndexQuery) throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
  return module.searchIndexQuery(root, query);
}

export function getSearchIndexStatistics(): Promise<{ indexedFileCount: number; databaseSizeBytes: number }> {
  const module = requireIndexModule();
  if (!module.searchIndexStatistics) throw new Error("Background search indexing is unavailable. Rebuild the Android app.");
  return module.searchIndexStatistics();
}

export function observeSearchIndex(listener: () => void): () => void {
  const subscription = requireIndexModule().addListener("onSearchIndexChanged", listener);
  return () => subscription.remove();
}
