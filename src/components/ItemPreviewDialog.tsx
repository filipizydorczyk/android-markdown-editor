import { useEffect } from 'react';
import { BackHandler, Image, Pressable, StyleSheet, View } from 'react-native';
import { Portal, useTheme } from 'react-native-paper';

import type { ItemRect } from '../utils/anchoredPlacement';
import { SelectedItemActions } from './SelectedItemActions';

export interface ItemPreview {
  uri: string;
  rect: ItemRect;
}

interface ItemPreviewDialogProps {
  preview: ItemPreview;
  onDismiss: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

export function ItemPreviewDialog({
  preview,
  onDismiss,
  onEdit,
  onRemove,
}: ItemPreviewDialogProps) {
  const { uri, rect } = preview;
  const theme = useTheme();

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      onDismiss();
      return true;
    });
    return () => subscription.remove();
  }, [onDismiss]);

  return (
    <Portal>
      <View style={StyleSheet.absoluteFill}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.colors.backdrop }]}
          onPress={onDismiss}
          accessibilityLabel="Close preview"
        />
        <Image
          source={{ uri }}
          style={{
            position: 'absolute',
            left: rect.x,
            top: rect.y,
            width: rect.width,
            height: rect.height,
            borderRadius: 12,
          }}
        />
        <SelectedItemActions rect={rect} onEdit={onEdit} onRemove={onRemove} />
      </View>
    </Portal>
  );
}


