import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

import { isTrashNote, unexpired, type TrashNote } from '../model/trash';

const TRASH_STORAGE_KEY = 'trash';
const TRASH_LIFETIME_MS = 7 * 24 * 60 * 60 * 1000;

type TrashState = {
  items: TrashNote[];
  isLoaded: boolean;
  error: string | null;
  addNotes: (notes: Omit<TrashNote, 'expiry'>[]) => Promise<void>;
  removeNote: (note: TrashNote) => Promise<void>;
  pruneExpired: () => Promise<void>;
};

export const useTrashStore = create<TrashState>()((set, get) => {
  let writeQueue: Promise<void> = Promise.resolve();

  function updateTrash(update: (items: TrashNote[]) => TrashNote[]): Promise<void> {
    const pending = writeQueue.then(async () => {
      const loadError = await loadPromise;
      if (loadError !== undefined) {
        throw loadError;
      }
      const items = unexpired(update(get().items), Date.now());
      await AsyncStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(items));
      set({ items });
    });
    writeQueue = pending.then(() => undefined, () => undefined);
    return pending;
  }

  async function loadTrash(): Promise<void> {
    const raw = await AsyncStorage.getItem(TRASH_STORAGE_KEY);
    if (!raw) {
      return;
    }
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed) || !parsed.every(isTrashNote)) {
      throw new Error('Saved trash has an invalid format.');
    }
    const items = unexpired(parsed, Date.now());
    if (items.length !== parsed.length) {
      await AsyncStorage.setItem(TRASH_STORAGE_KEY, JSON.stringify(items));
    }
    set({ items });
  }

  const loadPromise = Promise.resolve().then(loadTrash).then(
    () => {
      set({ isLoaded: true });
      return undefined;
    },
    (error: unknown) => {
      console.error('Could not load trash', error);
      set({
        isLoaded: true,
        error: error instanceof Error ? error.message : String(error),
      });
      return error ?? new Error('Could not load trash.');
    },
  );

  return {
    items: [],
    isLoaded: false,
    error: null,

    addNotes: (notes) => updateTrash((items) => [
      ...items,
      ...notes.map((note) => ({ ...note, expiry: Date.now() + TRASH_LIFETIME_MS })),
    ]),

    removeNote: (note) => updateTrash((items) => {
      const index = items.indexOf(note);
      if (index < 0) {
        throw new Error('This note is no longer in trash.');
      }
      return items.filter((_, itemIndex) => itemIndex !== index);
    }),

    pruneExpired: () => updateTrash((items) => items),
  };
});
