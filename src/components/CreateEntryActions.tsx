import { type Ref, useImperativeHandle, useState } from 'react';
import { FAB } from 'react-native-paper';

import { CreateNoteDialog } from './CreateNoteDialog';

export interface CreateEntryActionsHandle {
  closeMenu: () => boolean;
  openCreate: (kind: 'note' | 'folder') => void;
}

interface CreateEntryActionsProps {
  ref?: Ref<CreateEntryActionsHandle>;
  onCreateNote: (name: string) => Promise<void>;
  onCreateFolder: (name: string) => Promise<void>;
}

export function CreateEntryActions({ ref, onCreateNote, onCreateFolder }: CreateEntryActionsProps) {
  const [fabOpen, setFabOpen] = useState(false);
  const [createKind, setCreateKind] = useState<'note' | 'folder' | null>(null);

  useImperativeHandle(ref, () => ({
    openCreate: (kind) => {
      setFabOpen(false);
      setCreateKind(kind);
    },
    closeMenu: () => {
      if (!fabOpen) return false;
      setFabOpen(false);
      return true;
    },
  }), [fabOpen]);

  const createNote = async (name: string) => {
    await onCreateNote(name);
    setCreateKind(null);
  };

  const createFolder = async (name: string) => {
    await onCreateFolder(name);
    setCreateKind(null);
  };

  return (
    <>
      <FAB.Group
        open={fabOpen}
        visible
        icon="plus"
        accessibilityLabel="Add"
        onStateChange={({ open }) => setFabOpen(open)}
        actions={[
          {
            icon: 'file-document-outline',
            label: 'New note',
            accessibilityLabel: 'New note',
            onPress: () => {
              setFabOpen(false);
              setCreateKind('note');
            },
          },
          {
            icon: 'folder-outline',
            label: 'New folder',
            accessibilityLabel: 'New folder',
            onPress: () => {
              setFabOpen(false);
              setCreateKind('folder');
            },
          },
        ]}
      />
      <CreateNoteDialog
        visible={createKind === 'note'}
        title="New note"
        onDismiss={() => setCreateKind(null)}
        onCreate={createNote}
      />
      <CreateNoteDialog
        visible={createKind === 'folder'}
        title="New folder"
        onDismiss={() => setCreateKind(null)}
        onCreate={createFolder}
      />
    </>
  );
}
