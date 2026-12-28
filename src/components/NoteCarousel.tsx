import { memo, useCallback } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from 'react-native-paper';

import type { Note } from '../utils/notes';
import { NoteCard } from './NoteCard';

const CARD_SPACING = 12;
const CARD_WIDTH_RATIO = 0.7;

interface NoteCarouselProps {
  title: string;
  notes: Note[];
  onPressNote: (noteId: string) => void;
  onEditNote: (noteId: string) => void;
  onRemoveNote: (noteId: string) => void;
}

export const NoteCarousel = memo(function NoteCarousel({
  title,
  notes,
  onPressNote,
  onEditNote,
  onRemoveNote,
}: NoteCarouselProps) {
  const { width } = useWindowDimensions();
  const cardWidth = width * CARD_WIDTH_RATIO;

  const renderItem = useCallback(
    ({ item }: { item: Note }) => (
      <NoteCard
        note={item}
        width={cardWidth}
        onPress={onPressNote}
        onEdit={onEditNote}
        onRemove={onRemoveNote}
      />
    ),
    [cardWidth, onPressNote, onEditNote, onRemoveNote],
  );

  return (
    <View style={styles.section}>
      <Text variant="titleMedium" style={styles.title}>
        {title}
      </Text>
      {notes.length === 0 ? (
        <Text variant="bodyMedium" style={styles.empty}>
          No notes to show.
        </Text>
      ) : (
        <FlatList
          horizontal
          data={notes}
          keyExtractor={(note) => note.id}
          renderItem={renderItem}
          showsHorizontalScrollIndicator={false}
          snapToInterval={cardWidth + CARD_SPACING}
          decelerationRate="fast"
          contentContainerStyle={styles.content}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  section: {
    marginTop: 16,
  },
  title: {
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  empty: {
    paddingHorizontal: 16,
    opacity: 0.6,
  },
  content: {
    paddingHorizontal: 16,
  },
  separator: {
    width: CARD_SPACING,
  },
});
