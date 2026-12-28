import { type ComponentRef, type ReactNode, memo, useCallback } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { Checkbox, List } from 'react-native-paper';

import { useSearchStore } from '../stores/useSearchStore';
import { type Entry, isDirectory } from '../utils/notes';
import { HOLD_DELAY_MS } from './HoldPreview';

interface LeftSlotProps {
  color: string;
  style: StyleProp<ViewStyle>;
}

// Keeps the row icon and, in selection mode, the checkbox beside it.
function leftSlot(props: LeftSlotProps, icon: string, checkbox: ReactNode) {
  return (
    <View style={[props.style, styles.leftSlot]}>
      {checkbox}
      <List.Icon color={props.color} icon={icon} />
    </View>
  );
}

interface EntryRowProps {
  entry: Entry;
  pinned: boolean;
  selected: boolean;
  selectionMode: boolean;
  onToggle: (id: string) => void;
  onOpen: (entry: Entry) => void;
  onHold: (id: string) => void;
  registerNode: (id: string, node: ComponentRef<typeof View> | null) => void;
}

export const EntryRow = memo(function EntryRow({
  entry,
  pinned,
  selected,
  selectionMode,
  onToggle,
  onOpen,
  onHold,
  registerNode,
}: EntryRowProps) {
  const id = entry.id;
  const preview = useSearchStore((state) => state.previews[id]);
  const setNode = useCallback(
    (node: ComponentRef<typeof View> | null) => registerNode(id, node),
    [id, registerNode],
  );
  const onPress = useCallback(
    () => (selectionMode ? onToggle(id) : onOpen(entry)),
    [entry, id, onOpen, onToggle, selectionMode],
  );
  const onLongPress = useCallback(() => onHold(id), [id, onHold]);

  const checkbox = selectionMode ? (
    <Checkbox.Android status={selected ? 'checked' : 'unchecked'} onPress={onPress} />
  ) : null;

  return isDirectory(entry) ? (
    <View ref={setNode} collapsable={false}>
      <List.Item
        title={entry.name}
        description={`${entry.children.length} ${entry.children.length === 1 ? 'item' : 'items'}`}
        left={(props) => leftSlot(props, 'folder-outline', checkbox)}
        right={(props) => <List.Icon {...props} icon="chevron-right" />}
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={HOLD_DELAY_MS}
      />
    </View>
  ) : (
    <View ref={setNode} collapsable={false}>
      <List.Item
        title={entry.title}
        description={preview}
        descriptionNumberOfLines={2}
        left={(props) => leftSlot(props, 'file-document-outline', checkbox)}
        right={(props) =>
          pinned ? <List.Icon {...props} icon="pin" /> : null
        }
        onPress={onPress}
        onLongPress={onLongPress}
        delayLongPress={HOLD_DELAY_MS}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  leftSlot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingLeft: 0,
  },
});
