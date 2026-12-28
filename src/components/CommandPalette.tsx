import { ScrollView, StyleSheet } from 'react-native';
import { Divider, List, Modal, Portal, Searchbar, Text, useTheme } from 'react-native-paper';

import type { SearchResult } from '../stores/useSearchStore';

const commands = [
  { key: 'create-directory', title: 'Create new directory', icon: 'folder-plus-outline' },
  { key: 'create-note', title: 'Create new note', icon: 'file-document-outline' },
  { key: 'open-settings', title: 'Open settings', icon: 'cog-outline' },
  { key: 'open-trash', title: 'Open trash', icon: 'trash-can-outline' },
  { key: 'refresh', title: 'Refresh', icon: 'reload' },
] as const;

export type CommandKey = (typeof commands)[number]['key'];

interface CommandPaletteProps {
  visible: boolean;
  onDismiss: () => void;
  onCommand: (key: CommandKey) => void;
  query: string;
  onQueryChange: (query: string) => void;
  searchResults: SearchResult[];
  onOpenSearchResult: (id: string) => void;
  onFullSearch: (query: string) => void;
}

export function CommandPalette({
  visible,
  onDismiss,
  onCommand,
  query,
  onQueryChange,
  searchResults,
  onOpenSearchResult,
  onFullSearch,
}: CommandPaletteProps) {
  const theme = useTheme();

  const dismiss = () => {
    onQueryChange('');
    onDismiss();
  };

  const filteredCommands = commands.filter((command) =>
    command.title.toLowerCase().includes(query.trim().toLowerCase()),
  );

  // Portal depends on the PortalHost provided by PaperProvider in App.tsx.
  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={dismiss}
        contentContainerStyle={[
          styles.palette,
          { backgroundColor: theme.colors.elevation.level3 },
        ]}
      >
        <Searchbar
          placeholder="Search commands, directories, and notes"
          value={query}
          onChangeText={onQueryChange}
          autoFocus
        />
        <ScrollView keyboardShouldPersistTaps="handled">
          {query.trim().length > 0 && (
            <List.Item
              title={`Full search: ${query.trim()}`}
              style={styles.command}
              containerStyle={styles.commandContainer}
              left={(props) => <List.Icon {...props} icon="magnify" />}
              onPress={() => {
                const search = query.trim();
                dismiss();
                onFullSearch(search);
              }}
            />
          )}
          {filteredCommands.map((command) => (
            <List.Item
              key={command.key}
              title={command.title}
              style={styles.command}
              containerStyle={styles.commandContainer}
              left={(props) => <List.Icon {...props} icon={command.icon} />}
              onPress={() => {
                dismiss();
                onCommand(command.key);
              }}
            />
          ))}
          {searchResults.length > 0 && <Divider bold style={styles.divider} />}
          {searchResults.map((result) => (
            <List.Item
              key={result.id}
              title={result.name}
              style={styles.command}
              containerStyle={styles.commandContainer}
              onPress={() => {
                dismiss();
                onOpenSearchResult(result.id);
              }}
              left={(props) => (
                <List.Icon
                  {...props}
                  icon={result.type === 'directory' ? 'folder-outline' : 'file-document-outline'}
                />
              )}
            />
          ))}
          {filteredCommands.length === 0 && searchResults.length === 0 && (
            <Text variant="bodyMedium" style={styles.hint}>
              No matching names or commands.
            </Text>
          )}
        </ScrollView>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  palette: {
    position: 'absolute',
    top: 48,
    left: 16,
    right: 16,
    maxHeight: '80%',
    padding: 16,
    borderRadius: 16,
  },
  hint: {
    marginTop: 12,
    opacity: 0.6,
  },
  divider: {
    marginVertical: 8,
  },
  command: {
    paddingVertical: 2,
  },
  commandContainer: {
    marginVertical: 0,
  },
});
