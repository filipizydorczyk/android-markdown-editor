import { useRef, useState } from 'react';
import { Alert, ScrollView, StyleSheet } from 'react-native';
import { Button, Dialog, Portal } from 'react-native-paper';

import { useNotesStore } from '../stores/useNotesStore';
import type { TrashNote } from '../model/trash';
import { useTrashStore } from '../stores/useTrashStore';
import { MarkdownPreview } from './MarkdownPreview';

interface TrashNoteDialogProps {
  note: TrashNote;
  onDismiss: () => void;
}

export function TrashNoteDialog({ note, onDismiss }: TrashNoteDialogProps) {
  const restoreNote = useNotesStore((state) => state.restoreNote);
  const removeNote = useTrashStore((state) => state.removeNote);
  const [restoring, setRestoring] = useState(false);
  const [created, setCreated] = useState(false);
  const busy = useRef(false);

  const restore = async () => {
    if (busy.current) {
      return;
    }
    busy.current = true;
    setRestoring(true);
    let restored = created;
    try {
      if (!restored) {
        await restoreNote(note);
        restored = true;
        setCreated(true);
      }
      await removeNote(note);
      onDismiss();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      Alert.alert(
        restored ? 'Note restored, but trash could not be updated' : 'Could not restore note',
        restored ? `${message}\nThe restored file is safe. Retry to remove its trash copy.` : message,
      );
    } finally {
      busy.current = false;
      setRestoring(false);
    }
  };

  return (
    <Portal>
      <Dialog
        visible
        dismissable={!restoring}
        onDismiss={onDismiss}
        style={styles.dialog}
      >
        <Dialog.Title numberOfLines={2} style={styles.title}>{note.filename}</Dialog.Title>
        <Dialog.ScrollArea style={styles.scrollArea}>
          <ScrollView contentContainerStyle={styles.content}>
            <MarkdownPreview markdown={note.content} />
          </ScrollView>
        </Dialog.ScrollArea>
        <Dialog.Actions style={styles.actions}>
          <Button disabled={restoring} onPress={onDismiss}>Close</Button>
          <Button
            icon="restore"
            loading={restoring}
            disabled={restoring}
            onPress={() => void restore()}
          >
            {created ? 'Finish restore' : 'Restore note'}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    maxHeight: '85%',
  },
  title: {
    marginTop: 16,
    marginBottom: 8,
    marginHorizontal: 16,
  },
  scrollArea: {
    flexShrink: 1,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  content: {
    paddingVertical: 8,
  },
  actions: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
});
