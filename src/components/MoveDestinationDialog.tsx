import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, List, Portal, Text } from 'react-native-paper';

import { Breadcrumbs } from './Breadcrumbs';
import { CreateNoteDialog } from './CreateNoteDialog';
import { useNotesStore } from '../stores/useNotesStore';
import {
  type Directory,
  type Entry,
  getDirectoryTrail,
  isDirectory,
} from '../model/notes';

interface MoveDestinationDialogProps {
  visible: boolean;
  /** Number of items being moved, shown in the title. */
  itemCount: number;
  /** Home directory tree the folders are browsed from. */
  root: Directory | null;
  /** Folder ids of the path shown on Home when the dialog opens. */
  startPath: string[];
  /** Folders being moved. They are hidden so they can't be picked as their own destination. */
  excludedIds: string[];
  onDismiss: () => void;
  /** Called with the id of the folder the items should move into. */
  onSubmit: (destinationId: string) => void;
}

export function MoveDestinationDialog({
  visible,
  itemCount,
  root,
  startPath,
  excludedIds,
  onDismiss,
  onSubmit,
}: MoveDestinationDialogProps) {
  const createDirectory = useNotesStore((state) => state.createDirectory);
  const refresh = useNotesStore((state) => state.refresh);
  const [path, setPath] = useState(startPath);
  const [creatingFolder, setCreatingFolder] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    setCreatingFolder(false);
    if (visible) {
      setPath(startPath);
    }
  }

  const topLevel = root?.children ?? [];
  const trail = getDirectoryTrail(topLevel, path);
  const current = trail[trail.length - 1];
  const destinationId = current?.id ?? root?.id;
  const folders = (current ? current.children : topLevel).filter(
    (entry: Entry): entry is Directory => isDirectory(entry) && !excludedIds.includes(entry.id),
  );
  const labels = ['Home', ...trail.map((directory) => directory.name)];

  const createFolder = async (name: string) => {
    if (!destinationId) {
      throw new Error('No notes directory selected.');
    }
    await createDirectory(destinationId, name);
    setCreatingFolder(false);
    void refresh();
  };

  return (
    <>
      <Portal>
        <Dialog visible={visible} onDismiss={onDismiss}>
          <Dialog.Title>
            {`Move ${itemCount} ${itemCount === 1 ? 'item' : 'items'} to…`}
          </Dialog.Title>
          <View style={styles.navigation}>
            <IconButton
              icon="arrow-left"
              accessibilityLabel="Up one folder"
              disabled={path.length === 0}
              onPress={() => setPath(path.slice(0, -1))}
            />
            <View style={styles.breadcrumbs}>
              <Breadcrumbs labels={labels} onPressItem={(index) => setPath(path.slice(0, index))} />
            </View>
          </View>
          <Button
            icon="folder-plus-outline"
            disabled={!destinationId}
            onPress={() => setCreatingFolder(true)}
            style={styles.createFolder}
          >
            New folder
          </Button>
          <Dialog.ScrollArea>
            <ScrollView>
              {folders.length === 0 ? (
                <Text variant="bodyMedium" style={styles.empty}>
                  No subfolders here.
                </Text>
              ) : (
                folders.map((folder) => (
                  <List.Item
                    key={folder.id}
                    title={folder.name}
                    left={(props) => <List.Icon {...props} icon="folder-outline" />}
                    right={(props) => <List.Icon {...props} icon="chevron-right" />}
                    onPress={() => setPath([...path, folder.id])}
                  />
                ))
              )}
            </ScrollView>
          </Dialog.ScrollArea>
          <Dialog.Actions>
            <Button onPress={onDismiss}>Cancel</Button>
            <Button
              disabled={!destinationId}
              onPress={() => destinationId && onSubmit(destinationId)}
            >
              Move here
            </Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      {visible && creatingFolder && (
        <CreateNoteDialog
          visible
          title="New folder"
          onDismiss={() => setCreatingFolder(false)}
          onCreate={createFolder}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  navigation: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  breadcrumbs: {
    flex: 1,
  },
  createFolder: {
    alignSelf: 'flex-start',
    marginLeft: 16,
  },
  empty: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
});
