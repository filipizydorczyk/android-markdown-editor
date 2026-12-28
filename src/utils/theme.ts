import type { MD3Theme } from 'react-native-paper';

export type ThemeMode = 'system' | 'light' | 'dark';
type ColorScheme = 'light' | 'dark';

export const themeLabels: Record<ThemeMode, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

export function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'system' || value === 'light' || value === 'dark';
}

export function resolveThemeMode(mode: ThemeMode, systemScheme: ColorScheme | null | undefined): ColorScheme {
  return mode === 'system' ? (systemScheme === 'dark' ? 'dark' : 'light') : mode;
}

const lightColors: MD3Theme['colors'] = {
  primary: '#28675D',
  onPrimary: '#FFFFFF',
  primaryContainer: '#DCEDE5',
  onPrimaryContainer: '#123D35',
  secondary: '#52665E',
  onSecondary: '#FFFFFF',
  secondaryContainer: '#E5ECE6',
  onSecondaryContainer: '#253B32',
  tertiary: '#7B6244',
  onTertiary: '#FFFFFF',
  tertiaryContainer: '#F2E5D2',
  onTertiaryContainer: '#3D2C16',
  background: '#F8F7F3',
  onBackground: '#262C29',
  surface: '#FFFDF9',
  onSurface: '#262C29',
  surfaceVariant: '#ECEEE7',
  onSurfaceVariant: '#5C645E',
  outline: '#7A827B',
  outlineVariant: '#DCE0D7',
  error: '#B3261E',
  onError: '#FFFFFF',
  errorContainer: '#F9DEDC',
  onErrorContainer: '#410E0B',
  inverseSurface: '#2D3530',
  inverseOnSurface: '#F4F5EF',
  inversePrimary: '#A6D3C3',
  surfaceDisabled: 'rgba(38, 44, 41, 0.12)',
  onSurfaceDisabled: 'rgba(38, 44, 41, 0.38)',
  backdrop: 'rgba(26, 35, 30, 0.4)',
  shadow: '#000000',
  scrim: '#000000',
  elevation: {
    level0: 'transparent',
    level1: '#F3F4ED',
    level2: '#EFF2E9',
    level3: '#EAEFE5',
    level4: '#E7EDE2',
    level5: '#E3EADF',
  },
};

const darkColors: MD3Theme['colors'] = {
  primary: '#A6D3C3',
  onPrimary: '#10382F',
  primaryContainer: '#284E43',
  onPrimaryContainer: '#DCEDE5',
  secondary: '#BACCC2',
  onSecondary: '#263B31',
  secondaryContainer: '#3C5146',
  onSecondaryContainer: '#E0ECE3',
  tertiary: '#DEC3A0',
  onTertiary: '#402D16',
  tertiaryContainer: '#59432B',
  onTertiaryContainer: '#F2E5D2',
  background: '#171C19',
  onBackground: '#E4E8E0',
  surface: '#1C221E',
  onSurface: '#E4E8E0',
  surfaceVariant: '#3A453D',
  onSurfaceVariant: '#BEC8BE',
  outline: '#89968B',
  outlineVariant: '#414D43',
  error: '#F2B8B5',
  onError: '#601410',
  errorContainer: '#8C1D18',
  onErrorContainer: '#F9DEDC',
  inverseSurface: '#E4E8E0',
  inverseOnSurface: '#2D3530',
  inversePrimary: '#28675D',
  surfaceDisabled: 'rgba(228, 232, 224, 0.12)',
  onSurfaceDisabled: 'rgba(228, 232, 224, 0.38)',
  backdrop: 'rgba(0, 0, 0, 0.6)',
  shadow: '#000000',
  scrim: '#000000',
  elevation: {
    level0: 'transparent',
    level1: '#232C26',
    level2: '#28332B',
    level3: '#2D3930',
    level4: '#303D33',
    level5: '#344237',
  },
};

export function createAppTheme(base: MD3Theme, scheme: ColorScheme): MD3Theme {
  return {
    ...base,
    dark: scheme === 'dark',
    colors: scheme === 'dark' ? darkColors : lightColors,
  };
}
