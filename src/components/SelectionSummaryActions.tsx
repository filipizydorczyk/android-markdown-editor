import { StyleSheet, View } from 'react-native';
import { IconButton, Surface, Text } from 'react-native-paper';

interface SelectionSummaryActionsProps {
  count: number;
  onClearSelection: () => void;
  onMove: () => void;
  onRemove: () => void;
}

// Positioned in the top-right corner of its parent.
export function SelectionSummaryActions({
  count,
  onClearSelection,
  onMove,
  onRemove,
}: SelectionSummaryActionsProps) {
  return (
    <Surface elevation={3} style={styles.surface}>
      <View style={styles.row}>
        <IconButton
          icon="checkbox-marked"
          accessibilityLabel="Clear selection"
          onPress={onClearSelection}
        />
        <IconButton icon="cursor-move" accessibilityLabel="Move" onPress={onMove} />
        <IconButton icon="trash-can-outline" accessibilityLabel="Remove" onPress={onRemove} />
      </View>
      <Text variant="labelMedium" style={styles.count}>
        {count} selected
      </Text>
    </Surface>
  );
}

const styles = StyleSheet.create({
  surface: {
    position: 'absolute',
    top: 8,
    right: 8,
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 8,
    borderRadius: 28,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  count: {
    paddingHorizontal: 8,
  },
});
