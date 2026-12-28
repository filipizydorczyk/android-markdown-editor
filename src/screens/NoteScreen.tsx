import type { NavigationAction } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { File as FileSystemFile } from 'expo-file-system';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Keyboard, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import {
  Appbar,
  Chip,
  FAB,
  IconButton,
  SegmentedButtons,
  Text,
  useTheme,
} from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DeleteNoteDialog } from '../components/DeleteNoteDialog';
import { DiscardChangesDialog } from '../components/DiscardChangesDialog';
import { MoveDestinationDialog } from '../components/MoveDestinationDialog';
import type { MarkdownSelection } from '../components/MarkdownPreview';
import { NoteBody, type ContentState, type NoteMode } from '../components/NoteBody';
import { ProgressDialog } from '../components/ProgressDialog';
import { RenameEntryDialog } from '../components/RenameEntryDialog';
import { findNote, findParentPath, formatNoteDate, type Note } from '../utils/notes';
import type { RootStackParamList } from '../navigation/types';
import { useNotesStore } from '../stores/useNotesStore';
import { usePinnedStore } from '../stores/usePinnedStore';

type NoteScreenProps = NativeStackScreenProps<RootStackParamList, 'Note'>;

const FAB_BOTTOM_OFFSET = 100;
const FAB_KEYBOARD_OFFSET = 50;
const FAB_EDITOR_KEYBOARD_OFFSET = 80;

export function NoteScreen({ navigation, route }: NoteScreenProps) {
  const noteId = route.params.noteId;

  const root = useNotesStore((state) => state.root);
  const deleteEntry = useNotesStore((state) => state.deleteEntry);
  const editName = useNotesStore((state) => state.editName);
  const moveEntries = useNotesStore((state) => state.moveEntries);
  const saveNote = useNotesStore((state) => state.saveNote);
  const pinNote = usePinnedStore((state) => state.pinNote);
  const unpinNote = usePinnedStore((state) => state.unpinNote);
  // Keeps the note on screen while it is being removed, so the screen never shows "not found" during the back transition.
  const [deletedNote, setDeletedNote] = useState<Note | null>(null);
  const note = findNote(root?.children ?? [], noteId) ?? deletedNote ?? undefined;
  const isPinned = usePinnedStore((state) => note !== undefined && state.pinned.includes(note.id));
  const theme = useTheme();
  const [reloadKey, setReloadKey] = useState(0);
  const [mode, setMode] = useState<NoteMode>('preview');
  const [rawCursorPosition, setRawCursorPosition] = useState<number | null>(null);
  // initialState is the file content as loaded; editedState is what the user has changed it to.
  const [initialState, setInitialState] = useState('');
  const [editedState, setEditedState] = useState('');
  const [renameOpen, setRenameOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [moving, setMoving] = useState(false);
  const [saving, setSaving] = useState(false);
  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const [leaveOpen, setLeaveOpen] = useState(false);
  // Navigation the user has been asked to confirm, run once they agree to leave.
  const pendingLeaveActionRef = useRef<NavigationAction | null>(null);
  // Set for intentional navigation (delete, move, confirmed leave) that must bypass the unsaved-changes guard.
  const skipLeaveGuardRef = useRef(false);
  const [loaded, setLoaded] = useState<{ key: string; state: ContentState } | null>(null);

  const confirmLeave = () => {
    setLeaveOpen(false);
    const action = pendingLeaveActionRef.current;
    pendingLeaveActionRef.current = null;
    if (action) {
      skipLeaveGuardRef.current = true;
      navigation.dispatch(action);
    }
  };

  const editSelectionInRaw = ({ start, end }: MarkdownSelection) => {
    setRawCursorPosition(Math.max(0, Math.min(editedState.length, Math.floor((start + end) / 2))));
    setMode('raw');
  };

  const deleteNote = async () => {
    if (!note) {
      return;
    }
    setDeleteOpen(false);
    try {
      await deleteEntry(note.id, () => {
        setDeletedNote(note);
        skipLeaveGuardRef.current = true;
        navigation.goBack();
      });
    } catch (error) {
      Alert.alert('Could not delete', error instanceof Error ? error.message : String(error));
    }
  };

  const renameNote = async (name: string) => {
    if (!note) {
      return;
    }
    const newId = await editName(note.id, name);
    setRenameOpen(false);
    // Points the route at the renamed file so the screen keeps showing it.
    navigation.setParams({ noteId: newId });
  };

  const togglePin = async () => {
    if (!note) {
      return;
    }
    try {
      await (isPinned ? unpinNote(note.id) : pinNote(note.id));
    } catch (error) {
      Alert.alert('Could not update pin', error instanceof Error ? error.message : String(error));
    }
  };

  const saveCurrentNote = async () => {
    if (!note) {
      return;
    }
    const contentToSave = editedState;
    setSaving(true);
    try {
      await saveNote(note.id, contentToSave);
      setInitialState(contentToSave);
    } catch (error) {
      Alert.alert('Could not save', error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const submitMove = async (destinationId: string) => {
    if (!note) {
      return;
    }
    setMoveOpen(false);
    setMoving(true);
    try {
      const path = await moveEntries([note.id], destinationId);
      // The note's id changes when it moves, so return Home (where it now lives) instead of staying on this route.
      skipLeaveGuardRef.current = true;
      navigation.navigate('Home', { path });
    } catch (error) {
      Alert.alert('Could not move', error instanceof Error ? error.message : String(error));
    } finally {
      setMoving(false);
    }
  };

  const isDirty = editedState !== initialState;
  const requestKey = `${noteId}#${reloadKey}`;
  const content: ContentState =
    loaded?.key === requestKey ? loaded.state : { status: 'loading' };
  const fabBottom = keyboardHeight > 0
    ? (mode === 'edit' ? FAB_EDITOR_KEYBOARD_OFFSET : FAB_KEYBOARD_OFFSET)
    : FAB_BOTTOM_OFFSET;
  const parentPath = useMemo(
    () => (note ? (findParentPath(root?.children ?? [], note.id) ?? []) : []),
    [note, root],
  );

  useEffect(() => {
    let cancelled = false;
    new FileSystemFile(noteId).text().then(
      (text) => {
        if (!cancelled) {
          setInitialState(text);
          setEditedState(text);
          setLoaded({ key: requestKey, state: { status: 'ready' } });
        }
      },
      (error: unknown) => {
        if (!cancelled) {
          setLoaded({
            key: requestKey,
            state: {
              status: 'error',
              message: error instanceof Error ? error.message : String(error),
            },
          });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [noteId, requestKey]);

  useEffect(() => {
    const showSubscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (event) => setKeyboardHeight(event.endCoordinates.height),
    );
    const hideSubscription = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardHeight(0),
    );
    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (!isDirty) {
      return;
    }
    return navigation.addListener('beforeRemove', (event) => {
      if (skipLeaveGuardRef.current) {
        return;
      }
      event.preventDefault();
      pendingLeaveActionRef.current = event.data.action;
      setLeaveOpen(true);
    });
  }, [isDirty, navigation]);

  return (
    <KeyboardAvoidingView style={styles.container} behavior="padding">
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Appbar.Header style={{ backgroundColor: theme.colors.background }}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <Text variant="titleLarge" numberOfLines={1} style={styles.titleText}>
              {note?.title ?? 'Note not found'}
            </Text>
            {note && (
              <IconButton
                icon="pencil-outline"
                size={18}
                accessibilityLabel="Rename note"
                style={styles.iconButton}
                onPress={() => setRenameOpen(true)}
              />
            )}
            {note && (
              <IconButton
                icon="cursor-move"
                size={18}
                accessibilityLabel="Move note"
                style={styles.iconButton}
                onPress={() => setMoveOpen(true)}
              />
            )}
            {note && (
              <IconButton
                icon="trash-can-outline"
                size={18}
                iconColor={theme.colors.error}
                accessibilityLabel="Delete note"
                style={styles.iconButton}
                onPress={() => setDeleteOpen(true)}
              />
            )}
          </View>
          {note && (
            <Text
              variant="labelMedium"
              numberOfLines={1}
              style={{ color: theme.colors.onSurfaceVariant }}
            >
              Updated {formatNoteDate(note.updatedAt)}
            </Text>
          )}
        </View>
        {note && (
          <Chip
            compact
            mode={isPinned ? 'flat' : 'outlined'}
            icon={isPinned ? 'pin' : 'pin-outline'}
            onPress={() => void togglePin()}
            accessibilityLabel={isPinned ? 'Unpin note' : 'Pin note'}
            style={[styles.badge, !isPinned && { backgroundColor: theme.colors.background }]}
          >
            {isPinned ? 'Pinned' : 'Pin'}
          </Chip>
        )}
      </Appbar.Header>
      <View style={styles.modeBar}>
        <SegmentedButtons
          density="high"
          value={mode}
          onValueChange={(value) => {
            if (value !== mode) {
              setRawCursorPosition(null);
              setMode(value as NoteMode);
            }
          }}
          buttons={[
            { value: 'preview', label: 'Preview' },
            { value: 'edit', label: 'Edit' },
            { value: 'raw', label: 'Raw' },
          ]}
        />
      </View>
      <NoteBody
        hasNote={note !== undefined}
        content={content}
        mode={mode}
        markdown={editedState}
        noteId={noteId}
        extraContextMenuEnabled
        rawCursorPosition={rawCursorPosition}
        onEditSelectionInRaw={editSelectionInRaw}
        onMarkdownChange={setEditedState}
        onRetry={() => setReloadKey((key) => key + 1)}
      />
      <FAB
        icon="content-save-outline"
        label="Save"
        visible={isDirty}
        disabled={saving}
        onPress={() => void saveCurrentNote()}
        style={[
          styles.fab,
          {
            backgroundColor: theme.colors.primaryContainer,
            bottom: fabBottom,
          },
        ]}
      />
      <RenameEntryDialog
        visible={renameOpen}
        initialName={note?.title ?? ''}
        onDismiss={() => setRenameOpen(false)}
        onRename={renameNote}
      />
      <MoveDestinationDialog
        visible={moveOpen}
        itemCount={1}
        root={root}
        startPath={parentPath}
        excludedIds={[]}
        onDismiss={() => setMoveOpen(false)}
        onSubmit={(destinationId) => void submitMove(destinationId)}
      />
      <ProgressDialog visible={moving} text="Moving note…" />
      <DiscardChangesDialog
        visible={leaveOpen}
        onDismiss={() => setLeaveOpen(false)}
        onConfirm={confirmLeave}
      />
      <DeleteNoteDialog
        visible={deleteOpen}
        title="Delete note?"
        message={`"${note?.title ?? ''}" will be deleted. It can be restored from trash for 7 days.${isDirty ? ' Unsaved changes will be lost.' : ''}`}
        onDismiss={() => setDeleteOpen(false)}
        onConfirm={() => void deleteNote()}
      />
    </SafeAreaView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  titleBlock: {
    flex: 1,
    marginLeft: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    margin: 0,
  },
  titleText: {
    flexShrink: 1,
  },
  badge: {
    marginRight: 12,
  },
  modeBar: {
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  fab: {
    position: 'absolute',
    right: 16,
  },
});
