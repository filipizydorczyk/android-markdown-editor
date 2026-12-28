import { memo, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { Card, Text } from 'react-native-paper';

import { useSearchStore } from '../stores/useSearchStore';
import { formatNoteDate, type Note } from '../utils/notes';
import { HoldPreview } from './HoldPreview';

interface NoteCardProps {
  note: Note;
  width: number;
  onPress: (noteId: string) => void;
  onEdit: (noteId: string) => void;
  onRemove: (noteId: string) => void;
}

export const NoteCard = memo(function NoteCard({
  note,
  width,
  onPress,
  onEdit,
  onRemove,
}: NoteCardProps) {
  const noteId = note.id;
  const preview = useSearchStore((state) => state.previews[noteId]);
  const handlePress = useCallback(() => onPress(noteId), [noteId, onPress]);
  const handleEdit = useCallback(() => onEdit(noteId), [noteId, onEdit]);
  const handleRemove = useCallback(() => onRemove(noteId), [noteId, onRemove]);

  return (
    <HoldPreview onEdit={handleEdit} onRemove={handleRemove}>
      <Card mode="elevated" style={[styles.card, { width }]} onPress={handlePress}>
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" numberOfLines={1}>
            {note.title}
          </Text>
          <Text variant="bodyMedium" numberOfLines={3}>
            {preview}
          </Text>
          <Text variant="labelSmall">{formatNoteDate(note.updatedAt)}</Text>
        </Card.Content>
      </Card>
    </HoldPreview>
  );
});

const styles = StyleSheet.create({
  card: {
    minHeight: 140,
    borderRadius: 12,
  },
  content: {
    flex: 1,
    gap: 8,
  },
});
