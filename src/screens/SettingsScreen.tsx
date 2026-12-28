import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useRef, useState } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { Appbar, Button, List, Portal, Snackbar, Switch, Text, TextInput, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemePickerDialog } from '../components/ThemePickerDialog';
import type { RootStackParamList } from '../navigation/types';
import { useSearchStore } from '../stores/useSearchStore';
import { useNotesStore } from '../stores/useNotesStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { formatBytes } from '../utils/formatBytes';
import { themeLabels, type ThemeMode } from '../model/settings';

type SettingsScreenProps = NativeStackScreenProps<
  RootStackParamList,
  'Settings'
>;

export function SettingsScreen({ navigation }: SettingsScreenProps) {
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);
  const [savingPhotosPath, setSavingPhotosPath] = useState(false);
  const [photosPathMessage, setPhotosPathMessage] = useState<string | null>(null);
  const [pendingPrettyLinks, setPendingPrettyLinks] = useState<boolean | null>(null);
  const prettyLinksChange = useRef(0);
  const prettyLinks = useSettingsStore((state) => state.settings.prettyLinks);
  const photosRelativePath = useSettingsStore((state) => state.settings.photosRelativePath);
  const [photosPathDraft, setPhotosPathDraft] = useState(photosRelativePath);
  const themeMode = useSettingsStore((state) => state.settings.themeMode);
  const saveSettings = useSettingsStore((state) => state.saveSettings);
  const homeDirectory = useSettingsStore(
    (state) => state.settings.homeDirectory,
  );
  const pickHomeDirectory = useSettingsStore(
    (state) => state.pickHomeDirectory,
  );
  const resetSettings = useSettingsStore((state) => state.resetSettings);
  const databaseSizeBytes = useSearchStore((state) => state.databaseSizeBytes);
  const indexedFileCount = useSearchStore((state) => state.indexedFileCount);
  const indexStatus = useSearchStore((state) => state.indexStatus);
  const indexError = useSearchStore((state) => state.indexError);
  const indexStatsError = useSearchStore((state) => state.indexStatsError);
  const refreshIndexStats = useSearchStore((state) => state.refreshIndexStats);
  const isUpdatingNotes = useNotesStore((state) => state.isUpdating);
  const notesStatus = useNotesStore((state) => state.status);
  const notesError = useNotesStore((state) => state.error);
  const theme = useTheme();

  const handlePickHomeDirectory = async () => {
    try {
      await pickHomeDirectory();
    } catch (error) {
      Alert.alert(
        'Could not set home directory',
        error instanceof Error ? error.message : String(error),
      );
    }
  };

  const handleResetSettings = () => {
    Alert.alert('Reset settings', 'Restore all settings to their defaults and clear the search database? Your note files will not be deleted.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Reset', style: 'destructive', onPress: () => void restoreSettings() },
    ]);
  };

  const restoreSettings = async () => {
    const change = ++prettyLinksChange.current;
    try {
      await resetSettings();
      setPhotosPathDraft('');
      await refreshIndexStats();
    } catch (error) {
      Alert.alert('Could not reset settings', error instanceof Error ? error.message : String(error));
    } finally {
      if (change === prettyLinksChange.current) setPendingPrettyLinks(null);
    }
  };

  const selectTheme = async (mode: ThemeMode) => {
    setSavingTheme(true);
    try {
      await saveSettings({ themeMode: mode });
      setThemePickerOpen(false);
    } catch (error) {
      Alert.alert('Could not save theme', error instanceof Error ? error.message : String(error));
    } finally {
      setSavingTheme(false);
    }
  };

  const changePrettyLinks = async (enabled: boolean) => {
    const change = ++prettyLinksChange.current;
    setPendingPrettyLinks(enabled);
    try {
      await saveSettings({ prettyLinks: enabled });
    } catch (error) {
      Alert.alert('Could not save pretty links setting', error instanceof Error ? error.message : String(error));
    } finally {
      if (change === prettyLinksChange.current) setPendingPrettyLinks(null);
    }
  };

  const savePhotosPath = async () => {
    Keyboard.dismiss();
    setSavingPhotosPath(true);
    setPhotosPathMessage(null);
    try {
      const path = photosPathDraft.trim();
      await saveSettings({ photosRelativePath: path });
      setPhotosPathDraft(path);
      setPhotosPathMessage('Photos path saved.');
    } catch (error) {
      setPhotosPathMessage(`Could not save photos path: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      setSavingPhotosPath(false);
    }
  };

  useEffect(() => {
    void refreshIndexStats().catch((error: unknown) => {
      console.error('Could not load index statistics', error);
    });
  }, [refreshIndexStats]);

  const databaseSizeLabel = formatBytes(databaseSizeBytes);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Appbar.Header style={{ backgroundColor: theme.colors.background }}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Settings" />
      </Appbar.Header>
      <ScrollView contentContainerStyle={styles.content}>
        <List.Section>
          <List.Item
            title="Home directory"
            description={homeDirectory?.name ?? 'Not set'}
            onPress={handlePickHomeDirectory}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          <List.Item
            title="Sync"
            description="Not available yet"
            disabled
          />
          <View style={styles.photosPath}>
            <TextInput
              label="Photos relative path"
              value={photosPathDraft}
              onChangeText={setPhotosPathDraft}
              editable={!savingPhotosPath}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="~/images or ../images"
            />
            <Text variant="bodySmall">Leave blank for an absolute link. ~/ starts at the notes root; other paths start at the note.</Text>
            <Button mode="outlined" loading={savingPhotosPath} disabled={savingPhotosPath || photosPathDraft === photosRelativePath} onPress={() => void savePhotosPath()}>
              Save photos path
            </Button>
          </View>
        </List.Section>
        <List.Section>
          <List.Item
            title="App theme"
            description={themeLabels[themeMode]}
            onPress={() => setThemePickerOpen(true)}
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          />
          {/* <List.Item
            title="Markdown theme"
            description="Default"
            right={(props) => <List.Icon {...props} icon="chevron-right" />}
          /> */}
        </List.Section>
        <List.Section>
          <List.Item
            title="Support pretty links"
            description="Render links in a more readable form"
            right={() => (
              <Switch
                accessibilityLabel="Support pretty links"
                value={pendingPrettyLinks ?? prettyLinks}
                onValueChange={(enabled) => void changePrettyLinks(enabled)}
              />
            )}
          />
        </List.Section>
        <Button
          mode="contained"
          buttonColor={theme.colors.error}
          textColor={theme.colors.onError}
          onPress={handleResetSettings}
          style={styles.resetButton}
        >
          Reset settings
        </Button>
        <View style={styles.footer}>
          <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
            {`File tree: ${!homeDirectory ? 'Not configured' : isUpdatingNotes ? 'Refreshing' : notesStatus === 'error' ? 'Refresh failed' : notesStatus === 'ready' ? 'Up to date' : 'Idle'}\nSQLite database: ${databaseSizeLabel}\nIndexed files: ${indexedFileCount === null ? 'Unavailable' : indexedFileCount.toLocaleString()}\nIndexing: ${indexStatus === 'queued' ? 'Scheduled' : indexStatus === 'running' ? 'Running' : indexStatus === 'failed' ? 'Failed' : indexStatus === 'ready' ? 'Up to date' : 'Idle'}`}
          </Text>
          {notesStatus === 'error' && (
            <Text variant="bodySmall" style={{ color: theme.colors.error }}>
              {`Could not refresh notes: ${notesError}`}
            </Text>
          )}
          {indexStatsError && (
            <Text variant="bodySmall" style={{ color: theme.colors.error }}>
              {`Could not load index statistics: ${indexStatsError}`}
            </Text>
          )}
          {indexError && (
            <Text variant="bodySmall" style={{ color: theme.colors.error }}>
              {`Could not update the search index: ${indexError}`}
            </Text>
          )}
        </View>
      </ScrollView>
      <ThemePickerDialog
        visible={themePickerOpen}
        mode={themeMode}
        saving={savingTheme}
        onSelect={(mode) => void selectTheme(mode)}
        onDismiss={() => setThemePickerOpen(false)}
      />
      <Portal>
        <Snackbar visible={photosPathMessage !== null} onDismiss={() => setPhotosPathMessage(null)} duration={8000}>
          {photosPathMessage ?? ''}
        </Snackbar>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
  footer: {
    marginTop: 'auto',
    padding: 16,
    gap: 8,
  },
  photosPath: {
    paddingHorizontal: 16,
    gap: 8,
  },
  resetButton: {
    margin: 16,
  },
});
