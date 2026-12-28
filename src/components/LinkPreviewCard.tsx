import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Card, Text, TouchableRipple, useTheme } from 'react-native-paper';

import type { LinkMetadata } from '../model/link';
import { fetchLinkMetadata } from '../services/html';

type LinkPreviewCardProps = {
  url: string;
  label: string;
  onPress: (url: string) => void;
};

type PreviewState =
  | { url: string; status: 'loading' }
  | { url: string; status: 'ready'; metadata: LinkMetadata }
  | { url: string; status: 'error' };

const REQUEST_TIMEOUT_MS = 12000;

export function LinkPreviewCard({ url, label, onPress }: LinkPreviewCardProps) {
  const { colors, roundness } = useTheme();
  const [preview, setPreview] = useState<PreviewState>({ url, status: 'loading' });
  const [failedImage, setFailedImage] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timeout = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    fetchLinkMetadata(url, controller.signal).then(
      (metadata) => {
        if (active) setPreview({ url, status: 'ready', metadata });
      },
      () => {
        if (active) setPreview({ url, status: 'error' });
      },
    ).finally(() => clearTimeout(timeout));

    return () => {
      active = false;
      clearTimeout(timeout);
      controller.abort();
    };
  }, [url]);

  const current = preview.url === url ? preview : { url, status: 'loading' as const };
  const metadata = current.status === 'ready' ? current.metadata : undefined;
  const displayTitle = metadata?.title || label || url;

  return (
    <TouchableRipple
      onPress={() => onPress(url)}
      accessibilityRole="link"
      accessibilityLabel={`Open ${displayTitle}`}
      style={[styles.touchable, { borderRadius: roundness * 3 }]}
    >
      <Card mode="outlined">
        {metadata?.imageUrl && failedImage !== metadata.imageUrl ? (
          <Card.Cover
            source={{ uri: metadata.imageUrl }}
            style={styles.image}
            onError={() => setFailedImage(metadata.imageUrl ?? null)}
            accessibilityIgnoresInvertColors
          />
        ) : null}
        <Card.Content style={styles.content}>
          <Text variant="titleMedium" numberOfLines={2}>{displayTitle}</Text>
          {metadata?.description ? (
            <Text variant="bodyMedium" numberOfLines={3}>{metadata.description}</Text>
          ) : null}
          <Text variant="bodySmall" numberOfLines={2} style={{ color: colors.onSurfaceVariant }}>
            {url}
          </Text>
          {current.status !== 'ready' ? (
            <Text variant="labelSmall" style={{ color: colors.onSurfaceVariant }}>
              {current.status === 'loading' ? 'Loading preview...' : 'Preview unavailable'}
            </Text>
          ) : null}
        </Card.Content>
      </Card>
    </TouchableRipple>
  );
}

const styles = StyleSheet.create({
  content: {
    gap: 6,
    paddingVertical: 12,
  },
  image: {
    height: 160,
  },
  touchable: {
    overflow: 'hidden',
  },
});
