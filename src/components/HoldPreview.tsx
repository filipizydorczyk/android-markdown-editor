import {
  cloneElement,
  memo,
  useCallback,
  useState,
  type ComponentRef,
  type ReactElement,
} from 'react';
import { View } from 'react-native';
import { useTheme } from 'react-native-paper';
import { captureRef } from 'react-native-view-shot';

import type { ItemRect } from '../utils/anchoredPlacement';
import { ItemPreviewDialog, type ItemPreview } from './ItemPreviewDialog';

export const HOLD_DELAY_MS = 500;

interface HoldableProps {
  onLongPress?: () => void;
  delayLongPress?: number;
}

interface HoldPreviewProps {
  children: ReactElement<HoldableProps>;
  onEdit: () => void;
  onRemove: () => void;
}

export const HoldPreview = memo(function HoldPreview({
  children,
  onEdit,
  onRemove,
}: HoldPreviewProps) {
  const theme = useTheme();
  const [viewNode, setViewNode] = useState<ComponentRef<typeof View> | null>(null);
  const [preview, setPreview] = useState<ItemPreview | null>(null);

  const handleLongPress = useCallback(async () => {
    if (!viewNode) return;
    const [uri, rect] = await Promise.all([
      captureRef(viewNode, { format: 'png', result: 'tmpfile' }),
      new Promise<ItemRect>((resolve) =>
        viewNode.measureInWindow((x, y, width, height) =>
          resolve({ x, y, width, height }),
        ),
      ),
    ]);
    setPreview({ uri, rect });
  }, [viewNode]);

  const dismiss = useCallback(() => setPreview(null), []);
  const editFromPreview = useCallback(() => {
    setPreview(null);
    onEdit();
  }, [onEdit]);

  return (
    // collapsable={false} keeps this View in the native tree so it can be measured and captured on Android.
    <View
      ref={setViewNode}
      collapsable={false}
      style={{ backgroundColor: theme.colors.background }}
    >
      {cloneElement(children, {
        onLongPress: () => void handleLongPress(),
        delayLongPress: HOLD_DELAY_MS,
      })}
      {preview && (
        <ItemPreviewDialog
          preview={preview}
          onDismiss={dismiss}
          onEdit={editFromPreview}
          onRemove={onRemove}
        />
      )}
    </View>
  );
});
