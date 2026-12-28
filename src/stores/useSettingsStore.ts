import AsyncStorage from '@react-native-async-storage/async-storage';
import { Directory } from 'expo-file-system';
import { create } from 'zustand';

import { cancelSearchIndex } from '../../modules/vault-tree';
import { clearDatabase } from '../services/sqlite';
import { isThemeMode, type ThemeMode } from '../utils/theme';

export type HomeDirectory = {
  uri: string;
  name: string;
};

export type Settings = {
  homeDirectory: HomeDirectory | null;
  themeMode: ThemeMode;
  prettyLinks: boolean;
  photosRelativePath: string;
};

const SETTINGS_STORAGE_KEY = 'settings';
const DEFAULT_SETTINGS: Settings = {
  homeDirectory: null,
  themeMode: 'system',
  prettyLinks: false,
  photosRelativePath: '',
};

let settingsWriteQueue: Promise<void> = Promise.resolve();

function queueSettingsWrite(write: () => Promise<void>): Promise<void> {
  const pending = settingsWriteQueue.then(write, write);
  settingsWriteQueue = pending;
  return pending;
}

type SettingsState = {
  settings: Settings;
  isLoaded: boolean;
  isChangingHomeDirectory: boolean;
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  resetSettings: () => Promise<void>;
  pickHomeDirectory: () => Promise<void>;
};

export const useSettingsStore = create<SettingsState>()((set, get) => ({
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
}));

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
  useSettingsStore.setState({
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

void loadSettings();
