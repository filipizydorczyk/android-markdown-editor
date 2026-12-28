import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Alert, BackHandler, StyleSheet, View } from 'react-native';
import { Portal, Snackbar } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { ItemRect } from '../utils/anchoredPlacement';
import { Breadcrumbs } from '../components/Breadcrumbs';
import type { CommandKey } from '../components/CommandPalette';
import { CreateEntryActions, type CreateEntryActionsHandle } from '../components/CreateEntryActions';
import { DeleteNoteDialog } from '../components/DeleteNoteDialog';
import { NotesExplorerList } from '../components/NotesExplorerList';
import { HomeHeader } from '../components/HomeHeader';
import { MoveDestinationDialog } from '../components/MoveDestinationDialog';
import { ProgressDialog } from '../components/ProgressDialog';
import { PullToSearch } from '../components/PullToSearch';
import { RenameEntryDialog } from '../components/RenameEntryDialog';
import { SelectedItemActions } from '../components/SelectedItemActions';
import { SelectionSummaryActions } from '../components/SelectionSummaryActions';
import {
  type Directory,
  type Entry,
  findEntry,
  findParentPath,
  getDirectoryTrail,
  isDirectory,
} from '../model/notes';
import type { RootStackParamList } from '../navigation/types';
import { useNotesStore } from '../stores/useNotesStore';
import { useSearchStore } from '../stores/useSearchStore';
import { useSettingsStore } from '../stores/useSettingsStore';

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;

export function HomeScreen({ navigation, route }: HomeScreenProps) {
  const routePath = route.params?.path;
  const root = useNotesStore((state) => state.root);
  const status = useNotesStore((state) => state.status);
  const isUpdating = useNotesStore((state) => state.isUpdating);
  const error = useNotesStore((state) => state.error);
  const refresh = useNotesStore((state) => state.refresh);
  const createNote = useNotesStore((state) => state.createNote);
  const createDirectory = useNotesStore((state) => state.createDirectory);
  const deleteEntry = useNotesStore((state) => state.deleteEntry);
  const moveEntries = useNotesStore((state) => state.moveEntries);
  const query = useSearchStore((state) => state.query);
  const searchResults = useSearchStore((state) => state.results);
  const setQuery = useSearchStore((state) => state.setQuery);
  const fullSearch = useSearchStore((state) => state.fullSearch);
  const [movingCount, setMovingCount] = useState<number | null>(null);
  // Items chosen for the move dialog. They stay here while the dialog is open, even though Home's selection is cleared.
  const [pendingMoveIds, setPendingMoveIds] = useState<string[]>([]);
  const [moveDialogOpen, setMoveDialogOpen] = useState(false);
  const editName = useNotesStore((state) => state.editName);
  const homeDirectory = useSettingsStore((state) => state.settings.homeDirectory);
  const isSettingsLoaded = useSettingsStore((state) => state.isLoaded);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [refreshErrorVisible, setRefreshErrorVisible] = useState(status === 'error');
  const [deleteTarget, setDeleteTarget] = useState<{
    ids: string[];
    title: string;
    message: string;
  } | null>(null);
  const createEntryActions = useRef<CreateEntryActionsHandle>(null);
  // The entry being renamed and its current name, captured when the rename dialog opens.
  const [renameTarget, setRenameTarget] = useState<{ id: string; name: string } | null>(null);
  // The measured position of the single selected row, tagged with its id so a stale value is ignored.
  const [anchor, setAnchor] = useState<{ id: string; rect: ItemRect } | null>(null);

  const renameEntry = async (name: string) => {
    if (!renameTarget) {
      return;
    }
    await editName(renameTarget.id, name);
    setRenameTarget(null);
  };

  const currentDirectoryId = () => {
    const directoryId = currentDirectory?.id ?? homeDirectory?.uri;
    if (!directoryId) {
      throw new Error('No notes directory selected.');
    }
    return directoryId;
  };

  const createNoteHere = async (name: string) => {
    const noteId = await createNote(currentDirectoryId(), name);
    openNote(noteId);
    void refresh();
  };

  const createFolderHere = async (name: string) => {
    await createDirectory(currentDirectoryId(), name);
    void refresh();
  };

  const handleCommand = (key: CommandKey) => {
    switch (key) {
      case 'create-directory':
        createEntryActions.current?.openCreate('folder');
        break;
      case 'create-note':
        createEntryActions.current?.openCreate('note');
        break;
      case 'open-settings':
        navigation.navigate('Settings');
        break;
      case 'open-trash':
        navigation.navigate('Trash');
        break;
      case 'refresh':
        void refresh();
        break;
    }
  };

  const startFullSearch = (search: string) => {
    navigation.navigate('SearchResults', { query: search });
    void fullSearch(search).catch((error: unknown) => {
      console.error('Full search failed', error);
    });
  };

  const topLevel = useMemo(() => root?.children ?? [], [root]);
  const trail = useMemo(
    () => getDirectoryTrail(topLevel, routePath ?? []),
    [topLevel, routePath],
  );
  const pathIds = useMemo(() => trail.map((directory) => directory.id), [trail]);
  const isRoot = trail.length === 0;
  const currentDirectory: Directory | undefined = trail[trail.length - 1];
  const singleSelectedId = selectedIds.length === 1 ? selectedIds[0] : null;
  const singleAnchor =
    singleSelectedId !== null && anchor?.id === singleSelectedId ? anchor.rect : null;
  const notice = !isSettingsLoaded
    ? { icon: 'folder-outline', title: 'Loading notes…', loading: true }
    : !homeDirectory
      ? {
        icon: 'folder-plus-outline',
        title: 'No notes directory selected',
        description: 'Choose a folder with markdown or text notes in Settings.',
        actionLabel: 'Open settings',
        onAction: () => navigation.navigate('Settings'),
      }
      : null;

  const toggleSelected = useCallback(
    (id: string) =>
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((selectedId) => selectedId !== id) : [...prev, id],
      ),
    [],
  );

  const holdSelect = useCallback(
    (id: string) =>
      setSelectedIds((prev) => (prev.includes(id) ? prev : [...prev, id])),
    [],
  );

  const clearSelection = useCallback(() => setSelectedIds([]), []);

  // Deletes the given entries one by one, dropping each removed entry from the selection.
  const removeEntries = useCallback(
    async (ids: string[]) => {
      const removed: string[] = [];
      try {
        for (const id of ids) {
          await deleteEntry(id);
          removed.push(id);
        }
      } catch (error) {
        Alert.alert('Could not delete', error instanceof Error ? error.message : String(error));
      } finally {
        if (removed.length > 0) {
          setSelectedIds((prev) => prev.filter((selectedId) => !removed.includes(selectedId)));
        }
      }
    },
    [deleteEntry],
  );

  const requestDelete = useCallback((ids: string[]) => {
    const entries = ids.map((id) => findEntry(topLevel, id));
    const entry = entries[0];
    const hasFolder = entries.some((item) => item && isDirectory(item));
    const label = ids.length === 1 && entry
      ? `"${isDirectory(entry) ? entry.name : entry.title}"`
      : `${ids.length} items`;
    setDeleteTarget({
      ids,
      title: ids.length === 1 ? 'Delete item?' : 'Delete items?',
      message: `${label} will be deleted. Notes can be restored from trash for 7 days.${hasFolder ? ' Other files in folders are permanently deleted.' : ''}`,
    });
  }, [topLevel]);

  const onRemoveNote = useCallback(
    (noteId: string) => requestDelete([noteId]),
    [requestDelete],
  );

  const beginMove = useCallback(() => {
    setPendingMoveIds(selectedIds);
    setMoveDialogOpen(true);
    clearSelection();
  }, [clearSelection, selectedIds]);

  const cancelMove = useCallback(() => {
    setMoveDialogOpen(false);
    setSelectedIds(pendingMoveIds);
  }, [pendingMoveIds]);

  const submitMove = useCallback(
    async (destinationId: string) => {
      setMoveDialogOpen(false);
      setMovingCount(pendingMoveIds.length);
      try {
        const path = await moveEntries(pendingMoveIds, destinationId);
        navigation.navigate('Home', { path });
      } catch (error) {
        Alert.alert('Could not move', error instanceof Error ? error.message : String(error));
      } finally {
        setMovingCount(null);
      }
    },
    [moveEntries, navigation, pendingMoveIds],
  );

  const beginRename = useCallback(
    (entryId: string) => {
      const entry = findEntry(topLevel, entryId);
      if (entry) {
        clearSelection();
        setRenameTarget({ id: entry.id, name: isDirectory(entry) ? entry.name : entry.title });
      }
    },
    [clearSelection, topLevel],
  );

  const showPath = useCallback(
    (ids: string[]) => {
      clearSelection();
      navigation.setParams({ path: ids });
    },
    [clearSelection, navigation],
  );
  const openNote = useCallback(
    (noteId: string) => navigation.navigate('Note', { noteId }),
    [navigation],
  );

  const openEntry = useCallback(
    (entry: Entry) => {
      if (isDirectory(entry)) {
        const parentPath = findParentPath(topLevel, entry.id);
        if (!parentPath) {
          Alert.alert('Could not open', 'This directory could not be found.');
          return;
        }
        showPath([...parentPath, entry.id]);
      } else {
        openNote(entry.id);
      }
    },
    [openNote, showPath, topLevel],
  );

  const openSearchResult = (id: string) => {
    const entry = findEntry(topLevel, id);
    if (!entry) {
      Alert.alert('Could not open', 'This note or directory could not be found.');
      return;
    }
    openEntry(entry);
  };

  useEffect(() => {
    return useNotesStore.subscribe((state, previous) => {
      if (state.status !== previous.status) {
        setRefreshErrorVisible(state.status === 'error');
      }
    });
  }, []);

  useEffect(() => {
    const onHardwareBack = () => {
      if (!navigation.isFocused()) {
        return false;
      }
      if (selectedIds.length > 0) {
        clearSelection();
        return true;
      }
      if (createEntryActions.current?.closeMenu()) {
        return true;
      }
      if (isRoot) {
        return false;
      }
      showPath(pathIds.slice(0, -1));
      return true;
    };
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      onHardwareBack,
    );
    return () => subscription.remove();
  });

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <PullToSearch
        onCommand={handleCommand}
        query={query}
        onQueryChange={setQuery}
        searchResults={searchResults}
        onOpenSearchResult={openSearchResult}
        onFullSearch={startFullSearch}
      >
        {(scrollProps) => (
          <View style={styles.container}>
            <HomeHeader
              isRoot={isRoot}
              isUpdating={isUpdating}
              title={currentDirectory?.name}
              onBack={() => showPath(pathIds.slice(0, -1))}
              onSettings={() => navigation.navigate('Settings')}
              onTrash={() => navigation.navigate('Trash')}
            />
            <View style={styles.body}>
              {!isRoot && (
                <Breadcrumbs
                  labels={['Home', ...trail.map((directory) => directory.name)]}
                  onPressItem={(index) => showPath(pathIds.slice(0, index))}
                />
              )}
              <NotesExplorerList
                topLevel={topLevel}
                currentEntries={currentDirectory ? currentDirectory.children : topLevel}
                isRoot={isRoot}
                notice={notice}
                selectedIds={selectedIds}
                scrollProps={scrollProps}
                onOpenEntry={openEntry}
                onOpenNote={openNote}
                onRename={beginRename}
                onRemoveNote={onRemoveNote}
                onToggleSelected={toggleSelected}
                onHoldSelect={holdSelect}
                onAnchorChange={setAnchor}
              />
              {selectedIds.length > 1 && (
                <SelectionSummaryActions
                  count={selectedIds.length}
                  onClearSelection={clearSelection}
                  onMove={beginMove}
                  onRemove={() => requestDelete(selectedIds)}
                />
              )}
            </View>
            <CreateEntryActions
              ref={createEntryActions}
              onCreateNote={createNoteHere}
              onCreateFolder={createFolderHere}
            />
            <RenameEntryDialog
              visible={renameTarget !== null}
              initialName={renameTarget?.name ?? ''}
              onDismiss={() => setRenameTarget(null)}
              onRename={renameEntry}
            />
            <DeleteNoteDialog
              visible={deleteTarget !== null}
              title={deleteTarget?.title ?? ''}
              message={deleteTarget?.message ?? ''}
              onDismiss={() => setDeleteTarget(null)}
              onConfirm={() => {
                if (deleteTarget) {
                  setDeleteTarget(null);
                  void removeEntries(deleteTarget.ids);
                }
              }}
            />
            <MoveDestinationDialog
              visible={moveDialogOpen}
              itemCount={pendingMoveIds.length}
              root={root}
              startPath={pathIds}
              excludedIds={pendingMoveIds}
              onDismiss={cancelMove}
              onSubmit={(destinationId) => void submitMove(destinationId)}
            />
            <ProgressDialog
              visible={movingCount !== null}
              text={`Moving ${movingCount} ${movingCount === 1 ? 'item' : 'items'}…`}
            />
            {singleAnchor && (
              <Portal>
                <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
                  <SelectedItemActions
                    rect={singleAnchor}
                    onEdit={() => singleSelectedId && beginRename(singleSelectedId)}
                    onMove={beginMove}
                    onRemove={() => requestDelete(selectedIds)}
                  />
                </View>
              </Portal>
            )}
          </View>
        )}
      </PullToSearch>
      <Portal>
        <Snackbar
          visible={refreshErrorVisible}
          onDismiss={() => setRefreshErrorVisible(false)}
          duration={8000}
          action={{ label: 'Retry', onPress: () => void refresh() }}
        >
          {`Could not refresh notes: ${error ?? 'Unknown error'}`}
        </Snackbar>
      </Portal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  body: {
    flex: 1,
  },
});
