import * as DocumentPicker from 'expo-document-picker';
import { useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View } from 'react-native';
import { IconButton, Portal, Snackbar, Text, TextInput, useTheme } from 'react-native-paper';

import { savePickedImage } from '../services/images';
import { useNotesStore } from '../stores/useNotesStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { insertMarkdownImage } from '../utils/imagePaths';
import { MarkdownEditor } from './MarkdownEditor';
import { MarkdownPreview, type MarkdownSelection } from './MarkdownPreview';
import { NotesNotice } from './NotesNotice';
import { WordCount } from './WordCount';

export type NoteMode = 'preview' | 'edit' | 'raw';

export type ContentState =
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'error'; message: string };

type NoteBodyProps = {
  hasNote: boolean;
  content: ContentState;
  mode: NoteMode;
  markdown: string;
  extraContextMenuEnabled?: boolean;
  rawCursorPosition: number | null;
  noteId: string;
  onEditSelectionInRaw: (selection: MarkdownSelection) => void;
  onMarkdownChange: (markdown: string) => void;
  onRetry: () => void;
};

const monospaceFont = Platform.select({ ios: 'Menlo', default: 'monospace' });

export function NoteBody({
  hasNote,
  content,
  mode,
  markdown,
  extraContextMenuEnabled,
  rawCursorPosition,
  noteId,
  onEditSelectionInRaw,
  onMarkdownChange,
  onRetry,
}: NoteBodyProps) {
  if (!hasNote) {
    return (
      <Text variant="bodyLarge" style={styles.content}>
        This note could not be found.
      </Text>
    );
  }
  if (content.status === 'loading') {
    return <NotesNotice icon="file-document-outline" title="Loading note…" loading />;
  }
  if (content.status === 'error') {
    return (
      <NotesNotice
        icon="alert-circle-outline"
        title="Could not open this note"
        description={content.message}
        actionLabel="Try again"
        onAction={onRetry}
      />
    );
  }
  if (mode === 'preview') {
    return (
      <ScrollView contentContainerStyle={styles.content}>
        <MarkdownPreview
          markdown={markdown}
          noteId={noteId}
          extraContextMenuEnabled={extraContextMenuEnabled}
          onEditSelectionInRaw={onEditSelectionInRaw}
        />
      </ScrollView>
    );
  }
  if (mode === 'edit') {
    return (
      <View style={styles.editor}>
        <MarkdownEditor initialMarkdown={markdown} onChange={onMarkdownChange} />
      </View>
    );
  }
  return (
    <RawEditor
      markdown={markdown}
      initialCursorPosition={rawCursorPosition}
      noteId={noteId}
      onMarkdownChange={onMarkdownChange}
    />
  );
}

function RawEditor({
  markdown,
  initialCursorPosition,
  noteId,
  onMarkdownChange,
}: {
  markdown: string;
  initialCursorPosition: number | null;
  noteId: string;
  onMarkdownChange: (markdown: string) => void;
}) {
  const { colors } = useTheme();
  const root = useNotesStore((state) => state.root);
  const photosRelativePath = useSettingsStore((state) => state.settings.photosRelativePath);
  const selectionRef = useRef({
    start: initialCursorPosition ?? 0,
    end: initialCursorPosition ?? 0,
  });
  const pickingRef = useRef(false);
  const [picking, setPicking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selection, setSelection] = useState(
    initialCursorPosition === null
      ? undefined
      : { start: initialCursorPosition, end: initialCursorPosition },
  );

  const insertImage = async () => {
    if (pickingRef.current) return;
    pickingRef.current = true;
    const insertion = selectionRef.current;
    setPicking(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'image/*',
        copyToCacheDirectory: true,
      });
      if (result.canceled) return;
      const saved = await savePickedImage(result.assets[0], photosRelativePath, root, noteId);
      const inserted = insertMarkdownImage(markdown, insertion, saved.link);
      onMarkdownChange(inserted.markdown);
      selectionRef.current = inserted.selection;
      setSelection(inserted.selection);
      if (saved.warning) setMessage(saved.warning);
    } catch (error) {
      setMessage(`Could not insert image: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      pickingRef.current = false;
      setPicking(false);
    }
  };

  return (
    <View style={styles.editor}>
      <TextInput
        multiline
        value={markdown}
        onChangeText={onMarkdownChange}
        editable={!picking}
        autoFocus={initialCursorPosition !== null}
        selection={selection}
        onSelectionChange={(event) => {
          selectionRef.current = event.nativeEvent.selection;
          setSelection(event.nativeEvent.selection);
        }}
        style={styles.rawInput}
        contentStyle={[styles.rawContent, { fontFamily: monospaceFont }]}
        accessibilityLabel="Raw markdown"
      />
      <WordCount markdown={markdown} />
      <View style={[styles.toolbar, { backgroundColor: colors.elevation.level2, borderTopColor: colors.outlineVariant }]}>
        <IconButton
          icon="image-plus"
          accessibilityLabel="Insert image"
          disabled={picking}
          onPress={() => void insertImage()}
        />
      </View>
      <Portal>
        <Snackbar visible={message !== null} onDismiss={() => setMessage(null)} duration={8000}>
          {message ?? ''}
        </Snackbar>
      </Portal>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: 16,
  },
  editor: {
    flex: 1,
  },
  rawInput: {
    flex: 1,
  },
  rawContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  toolbar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    paddingHorizontal: 8,
  },
});
