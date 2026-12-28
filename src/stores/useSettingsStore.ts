import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory } from 'expo-file-system';
import { create } from 'zustand';

import { cancelSearchIndex } from '../../modules/vault-tree';
import { DEFAULT_SETTINGS, isThemeMode, type Settings } from '../model/settings';
import { clearDatabase } from '../services/sqlite';

const SETTINGS_STORAGE_KEY = 'settings';

type SettingsState = {
  settings: Settings;
  isLoaded: boolean;
  isChangingHomeDirectory: boolean;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  pickHomeDirectory: () => Promise<void>;
};

export const useSettingsStore = create<SettingsState>()((set, get) => {
  let settingsWriteQueue: Promise<void> = Promise.resolve();

  function queueSettingsWrite(write: () => Promise<void>): Promise<void> {
    const pending = settingsWriteQueue.then(write, write);
    settingsWriteQueue = pending;
    return pending;
  }

  async function loadSettings() {
    let stored: Partial<Settings> = {};
    try {
      const raw = await AsyncStorage.getItem(SETTINGS_STORAGE_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
          throw new Error('Saved settings must be an object.');
        }
        stored = parsed;
      }
    } catch (error) {
      console.error('Could not load settings', error);
      stored = {};
    }
    const themeMode = stored.themeMode;
    if (themeMode !== undefined && !isThemeMode(themeMode)) {
      console.warn('Unrecognized saved app theme; using System.');
    }
    const prettyLinks = stored.prettyLinks;
    if (prettyLinks !== undefined && typeof prettyLinks !== 'boolean') {
      console.warn('Unrecognized saved pretty links setting; disabling it.');
    }
    const photosRelativePath = stored.photosRelativePath;
    if (photosRelativePath !== undefined && typeof photosRelativePath !== 'string') {
      console.warn('Unrecognized saved photos path; using an absolute path.');
    }
    set({
      settings: {
        ...DEFAULT_SETTINGS,
        ...stored,
        themeMode: isThemeMode(themeMode) ? themeMode : DEFAULT_SETTINGS.themeMode,
        prettyLinks: typeof prettyLinks === 'boolean' ? prettyLinks : DEFAULT_SETTINGS.prettyLinks,
        photosRelativePath: typeof photosRelativePath === 'string' ? photosRelativePath : DEFAULT_SETTINGS.photosRelativePath,
      },
      isLoaded: true,
    });
  }

  // Hydrate after Zustand has installed the returned state.
  void Promise.resolve().then(loadSettings);

  return {
    settings: DEFAULT_SETTINGS,
    isLoaded: false,
    isChangingHomeDirectory: false,

    saveSettings: (patch) =>
      queueSettingsWrite(async () => {
        const changingHome = patch.homeDirectory !== undefined
          && patch.homeDirectory?.uri !== get().settings.homeDirectory?.uri;
        if (changingHome) set({ isChangingHomeDirectory: true });
        try {
          if (changingHome) await cancelSearchIndex(false);
          const settings = { ...get().settings, ...patch };
          await AsyncStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
          set({ settings, isChangingHomeDirectory: false });
        } catch (error) {
          if (changingHome) set({ isChangingHomeDirectory: false });
          throw error;
        }
      }),

    resetSettings: () =>
      queueSettingsWrite(async () => {
        set({ isChangingHomeDirectory: true });
        try {
          await clearDatabase();
          await AsyncStorage.setItem(
            SETTINGS_STORAGE_KEY,
            JSON.stringify(DEFAULT_SETTINGS),
          );
          set({ settings: DEFAULT_SETTINGS, isChangingHomeDirectory: false });
        } catch (error) {
          set({ isChangingHomeDirectory: false });
          throw error;
        }
      }),

    pickHomeDirectory: async () => {
      let directory: Directory;
      try {
        directory = await Directory.pickDirectoryAsync();
      } catch (error) {
        // Dismissing the system picker rejects with this code; it is not an error.
        if ((error as { code?: string }).code === 'ERR_PICKER_CANCELLED') {
          return;
        }
        throw error;
      }
      await get().saveSettings({
        homeDirectory: { uri: directory.uri, name: directory.name },
      });
    },
  };
});
