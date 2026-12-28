import { useState } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { IconButton, Surface } from 'react-native-paper';

import { type BarSize, type ItemRect, placeAboveOrBelow } from '../utils/anchoredPlacement';

interface SelectedItemActionsProps {
  rect: ItemRect;
  onEdit: () => void;
  /** Omit where moving isn't offered (such as the hold preview outside of selection). */
  onMove?: () => void;
  onRemove: () => void;
}

// Absolutely positioned, so it must be rendered inside a positioned parent such as a Portal.
export function SelectedItemActions({ rect, onEdit, onMove, onRemove }: SelectedItemActionsProps) {
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const [barSize, setBarSize] = useState<BarSize | null>(null);
  const { left, top } = placeAboveOrBelow(rect, barSize ?? { width: 0, height: 0 }, {
    width: windowWidth,
    height: windowHeight,
  });

  return (
    <Surface
      elevation={3}
      onLayout={(event) => setBarSize(event.nativeEvent.layout)}
      style={[styles.actions, { left, top, opacity: barSize ? 1 : 0 }]}
    >
      <IconButton icon="pencil-outline" accessibilityLabel="Edit" onPress={onEdit} />
      {onMove && <IconButton icon="cursor-move" accessibilityLabel="Move" onPress={onMove} />}
      <IconButton icon="trash-can-outline" accessibilityLabel="Remove" onPress={onRemove} />
    </Surface>
  );
}

const styles = StyleSheet.create({
  actions: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 28,
  },
});
