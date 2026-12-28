export type ThemeMode = 'system' | 'light' | 'dark';

export const themeLabels: Record<ThemeMode, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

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

export const DEFAULT_SETTINGS: Settings = {
  homeDirectory: null,
  themeMode: 'system',
  prettyLinks: false,
  photosRelativePath: '',
};
