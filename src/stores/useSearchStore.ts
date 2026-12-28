import { AppState } from "react-native";
import { create } from "zustand";

import {
  getSearchIndexPreviews,
  getSearchIndexPreviewChanges,
  getSearchIndexStatistics,
  getSearchIndexStatus,
  observeSearchIndex,
  querySearchIndex,
  scheduleSearchIndex,
  type SearchIndexStatus,
} from "../../modules/vault-tree";
import { type Directory, type Entry, getAllNotes, getNotePreview, isDirectory } from "../utils/notes";
import { useNotesStore } from "./useNotesStore";
import { useSettingsStore } from "./useSettingsStore";

export type SearchResult = {
  id: string;
  type: "directory" | "note";
  name: string;
};

export type FullSearchResult = SearchResult & {
  description: string;
};

type SearchState = {
  query: string;
  results: SearchResult[];
  setQuery: (query: string) => void;
  /** Schedule an independent index of the selected vault. */
  index: (force?: boolean) => Promise<void>;
  syncIndexStatus: () => Promise<void>;
  loadCachedPreviews: (rootId: string) => Promise<void>;
  fullSearch: (query: string) => Promise<FullSearchResult[]>;
  isFullSearching: boolean;
  fullSearchResults: FullSearchResult[];
  fullSearchError: string | null;
  previews: Record<string, string>;
  databaseSizeBytes: number | null;
  indexedFileCount: number | null;
  isIndexing: boolean;
  indexStatus: SearchIndexStatus["status"];
  indexError: string | null;
  indexStatsError: string | null;
  refreshIndexStats: () => Promise<void>;
};

let latestFullSearchId = 0;
let latestIndexId = 0;
let latestStatusId = 0;
let latestPreviewLoadId = 0;
let lastFullSearchQuery = "";
let lastCompletedGeneration: string | null = null;
let lastPreviewGeneration: string | null = null;
let lastPreviewSequence = 0;
let reindexAfterRefresh = false;

function searchEntries(root: Directory | null, query: string): SearchResult[] {
  const search = query.trim().toLowerCase();
  if (!root || !search) return [];

  const directories: SearchResult[] = [];
  const notes: SearchResult[] = [];
  const visit = (entries: Entry[]) => {
    for (const entry of entries) {
      if (isDirectory(entry)) {
        if (entry.name.toLowerCase().includes(search)) {
          directories.push({ id: entry.id, type: "directory", name: entry.name });
        }
        visit(entry.children);
      } else if (entry.title.toLowerCase().includes(search)) {
        notes.push({ id: entry.id, type: "note", name: entry.title });
      }
    }
  };
  visit(root.children);
  return [...directories, ...notes];
}

export const useSearchStore = create<SearchState>()((set, get) => ({
  query: "",
  results: [],
  isFullSearching: false,
  fullSearchResults: [],
  fullSearchError: null,
  previews: {},
  databaseSizeBytes: null,
  indexedFileCount: null,
  isIndexing: false,
  indexStatus: "idle",
  indexError: null,
  indexStatsError: null,
  setQuery: (query) => {
    set({ query, results: searchEntries(useNotesStore.getState().root, query) });
  },
  index: async (force = false) => {
    const root = useNotesStore.getState().root;
    if (!root) throw new Error("Load a notes directory before updating its search index.");
    if (useSettingsStore.getState().isChangingHomeDirectory) {
      throw new Error("Cannot schedule indexing while changing the notes directory.");
    }
    try {
      set({ isIndexing: true, indexStatus: "queued", indexError: null });
      await scheduleSearchIndex(root.id, force);
      if (useNotesStore.getState().root?.id === root.id) await get().syncIndexStatus();
    } catch (error) {
      if (useNotesStore.getState().root?.id === root.id) {
        set({ isIndexing: false, indexStatus: "failed", indexError: error instanceof Error ? error.message : String(error) });
      }
      throw error;
    }
  },

  syncIndexStatus: async () => {
    const requestId = ++latestStatusId;
    const status = await getSearchIndexStatus();
    const root = useNotesStore.getState().root;
    if (requestId !== latestStatusId || !root || root.id !== status.root) return;
    set({
      indexStatus: status.status,
      isIndexing: status.status === "queued" || status.status === "running",
      indexError: status.error,
    });
    if (status.status !== "ready" && status.generation && status.processed > 0) {
      const after = status.generation === lastPreviewGeneration ? lastPreviewSequence : 0;
      const changes = await getSearchIndexPreviewChanges(root.id, status.generation, after);
      if (requestId !== latestStatusId || useNotesStore.getState().root?.id !== root.id) return;
      if (changes.length > 0) {
        latestPreviewLoadId += 1;
        lastPreviewGeneration = status.generation;
        lastPreviewSequence = changes[changes.length - 1].sequence;
        set((state) => ({
          previews: {
            ...state.previews,
            ...Object.fromEntries(changes.map((note) => [note.id, getNotePreview(note.preview)])),
          },
        }));
      }
    }
    if (status.status === "ready" && status.generation !== lastCompletedGeneration) {
      await get().loadCachedPreviews(root.id);
      await get().refreshIndexStats();
      if (requestId !== latestStatusId || useNotesStore.getState().root?.id !== root.id) return;
      lastCompletedGeneration = status.generation;
      if (lastFullSearchQuery) await get().fullSearch(lastFullSearchQuery);
    }
  },

  refreshIndexStats: async () => {
    try {
      const stats = await getSearchIndexStatistics();
      set({ ...stats, indexStatsError: null });
    } catch (error) {
      set({
        databaseSizeBytes: null,
        indexedFileCount: null,
        indexStatsError: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  },

  fullSearch: async (query) => {
    const requestId = ++latestFullSearchId;
    lastFullSearchQuery = query;
    set({ isFullSearching: true, fullSearchResults: [], fullSearchError: null });
    try {
      const { root, error } = useNotesStore.getState();
      if (!root) throw new Error(error ?? "Load a notes directory before searching.");
      const words = query.match(/[\p{L}\p{N}\p{M}_]+/gu);
      if (!words) throw new Error("Enter at least one word to search.");
      const results = await querySearchIndex(root.id, words.map((word) => `"${word}"`).join(" AND "));
      const currentRoot = useNotesStore.getState().root;
      if (requestId === latestFullSearchId && root.id === currentRoot?.id) {
        const availableIds = new Set(getAllNotes(currentRoot.children).map((note) => note.id));
        const availableResults = results.filter((result) => availableIds.has(result.id));
        set({ fullSearchResults: availableResults, fullSearchError: null });
        return availableResults;
      }
      return [];
    } catch (error) {
      if (requestId === latestFullSearchId) {
        set({ fullSearchError: error instanceof Error ? error.message : String(error) });
      }
      throw error;
    } finally {
      if (requestId === latestFullSearchId) set({ isFullSearching: false });
    }
  },

  loadCachedPreviews: async (rootId) => {
    const indexId = latestIndexId;
    const requestId = ++latestPreviewLoadId;
    const previews = await getSearchIndexPreviews(rootId);
    if (requestId === latestPreviewLoadId && indexId === latestIndexId && useNotesStore.getState().root?.id === rootId) {
      set({ previews: Object.fromEntries(previews.map((note) => [note.id, getNotePreview(note.preview)])) });
    }
  },

}));

useNotesStore.subscribe((state, previous) => {
  if (state.isUpdating && !previous.isUpdating && previous.isTreeVerified) {
    reindexAfterRefresh = true;
  }
  if (state.root !== previous.root) {
    const { query, setQuery } = useSearchStore.getState();
    if (query.trim()) setQuery(query);
    if (state.root?.id !== previous.root?.id) {
      latestIndexId += 1;
      latestStatusId += 1;
      latestFullSearchId += 1;
      lastFullSearchQuery = "";
      lastCompletedGeneration = null;
      lastPreviewGeneration = null;
      lastPreviewSequence = 0;
      reindexAfterRefresh = false;
      useSearchStore.setState({
        fullSearchResults: [], fullSearchError: null, isFullSearching: false,
        previews: {}, isIndexing: false, indexStatus: "idle", indexError: null,
      });
      if (state.root) {
        void useSearchStore.getState().loadCachedPreviews(state.root.id).catch((error: unknown) => {
          console.error("Could not load cached note previews", error);
          if (state.root?.id === useNotesStore.getState().root?.id) {
            useSearchStore.setState({ indexError: error instanceof Error ? error.message : String(error) });
          }
        });
        void useSearchStore.getState().index().catch((error: unknown) => {
          console.error("Could not schedule search indexing", error);
        });
      }
    }
  }
  if (state.indexRevision !== previous.indexRevision && state.root) {
    if (previous.isUpdating && lastFullSearchQuery) {
      void useSearchStore.getState().fullSearch(lastFullSearchQuery).catch((error: unknown) => {
        console.error("Could not refresh search results", error);
      });
    }
    const refreshFinished = previous.isUpdating && !state.isUpdating;
    if (!refreshFinished || reindexAfterRefresh) {
      void useSearchStore.getState().index(true).catch((error: unknown) => {
        console.error("Could not schedule search indexing", error);
      });
    }
    if (refreshFinished) reindexAfterRefresh = false;
  }
});

function refreshWorkerStatus() {
  const rootId = useNotesStore.getState().root?.id;
  if (!rootId) return;
  void useSearchStore.getState().syncIndexStatus().catch((error: unknown) => {
    console.error("Could not load search indexing status", error);
    if (useNotesStore.getState().root?.id === rootId) {
      useSearchStore.setState({
        isIndexing: false,
        indexStatus: "failed",
        indexError: error instanceof Error ? error.message : String(error),
      });
    }
  });
}

try {
  observeSearchIndex(refreshWorkerStatus);
} catch (error) {
  console.error("Could not observe search indexing", error);
}
AppState.addEventListener("change", (state) => {
  if (state === "active" && useNotesStore.getState().root) refreshWorkerStatus();
});
