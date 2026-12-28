import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { getAllNotes } from '../model/notes';
import { useNotesStore } from './useNotesStore';

const PINNED_STORAGE_KEY = 'pinned';

type PinnedState = {
  /** URLs (note ids) of pinned notes, in the order they were pinned. */
  pinned: string[];
  /** Adds the note to the pinned list and saves it. Errors are thrown to the caller. */
  pinNote: (url: string) => Promise<void>;
  /** Removes the note from the pinned list and saves it. Errors are thrown to the caller. */
  unpinNote: (url: string) => Promise<void>;
  /** Drops pinned URLs that no longer match a note in the notes store. Does nothing until notes are loaded. */
  verify: () => void;
};

export const usePinnedStore = create<PinnedState>()((set, get) => {
  async function savePinned(pinned: string[]): Promise<void> {
    await AsyncStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(pinned));
  }

  async function loadPinned() {
    let stored: string[] = [];
    try {
      const raw = await AsyncStorage.getItem(PINNED_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          stored = parsed.filter((url): url is string => typeof url === 'string');
        }
      }
    } catch {
      stored = [];
    }
    set({ pinned: stored });
    get().verify();
  }

  // Waits for the stored list to be read so a pin made during startup can't overwrite it.
  const loadPromise = Promise.resolve().then(loadPinned);

  useNotesStore.subscribe(() => {
    get().verify();
  });

  return {
    pinned: [],

    pinNote: async (url) => {
      await loadPromise;
      if (get().pinned.includes(url)) {
        return;
      }
      const pinned = [...get().pinned, url];
      await savePinned(pinned);
      set({ pinned });
    },

    unpinNote: async (url) => {
      await loadPromise;
      if (!get().pinned.includes(url)) {
        return;
      }
      const pinned = get().pinned.filter((pinnedUrl) => pinnedUrl !== url);
      await savePinned(pinned);
      set({ pinned });
    },

    verify: () => {
      const { root } = useNotesStore.getState();
      // Without a loaded tree every pinned note would look missing, so wait for the notes to load.
      if (!root) {
        return;
      }
      const existingUrls = new Set(getAllNotes(root.children).map((note) => note.id));
      const { pinned } = get();
      const verified = pinned.filter((url) => existingUrls.has(url));
      if (verified.length === pinned.length) {
        return;
      }
      set({ pinned: verified });
      // If saving fails, the next pin or unpin saves the list again.
      void savePinned(verified).catch(() => {});
    },
  };
});
