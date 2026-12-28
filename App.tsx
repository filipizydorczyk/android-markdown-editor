import { MaterialDesignIcons } from '@react-native-vector-icons/material-design-icons';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ComponentProps } from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';
import { MD3LightTheme, PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { RootNavigator } from './src/navigation/RootNavigator';
import { useSettingsStore } from './src/stores/useSettingsStore';
import { createAppTheme, resolveThemeMode } from './src/utils/theme';

const themes = {
  light: createAppTheme(MD3LightTheme, 'light'),
  dark: createAppTheme(MD3LightTheme, 'dark'),
};

const paperSettings: ComponentProps<typeof PaperProvider>['settings'] = {
  icon: ({ direction, ...props }) => (
    <MaterialDesignIcons
      {...props}
      style={{
        transform: [{ scaleX: direction === 'rtl' ? -1 : 1 }],
        lineHeight: props.size,
        backgroundColor: 'transparent',
      }}
      pointerEvents="none"
      selectable={false}
      {...(Platform.OS === 'web'
        ? { role: 'img', focusable: false }
        : {
            accessibilityElementsHidden: true,
            importantForAccessibility: 'no-hide-descendants',
          })}
    />
  ),
};

export default function App() {
  const systemScheme = useColorScheme();
  const mode = useSettingsStore((state) => state.settings.themeMode);
  const isLoaded = useSettingsStore((state) => state.isLoaded);
  const theme = themes[resolveThemeMode(mode, systemScheme)];

  useEffect(() => {
    if (isLoaded) {
      Appearance.setColorScheme(mode === 'system' ? 'auto' : mode);
    }
  }, [isLoaded, mode]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: theme.colors.background }}>
      <SafeAreaProvider>
        <PaperProvider theme={theme} settings={paperSettings}>
          {isLoaded && <RootNavigator />}
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
