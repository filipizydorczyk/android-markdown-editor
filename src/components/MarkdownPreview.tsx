import { useCallback, useMemo, useState } from 'react';
import { Linking } from 'react-native';
import { Portal, Snackbar, useTheme } from 'react-native-paper';
import { EnrichedMarkdownText, type MarkdownLinkBlock } from 'react-native-enriched-markdown';

import { getNoteFolders, resolveNoteImage } from '../services/images';
import { useNotesStore } from '../stores/useNotesStore';
import { useSettingsStore } from '../stores/useSettingsStore';
import { LinkPreviewCard } from './LinkPreviewCard';

export type MarkdownSelection = { start: number; end: number };

type MarkdownPreviewProps = {
  markdown: string;
  noteId?: string;
  extraContextMenuEnabled?: boolean;
  onEditSelectionInRaw?: (selection: MarkdownSelection) => void;
};

export function MarkdownPreview({
  markdown,
  noteId,
  extraContextMenuEnabled = false,
  onEditSelectionInRaw,
}: MarkdownPreviewProps) {
  const { colors, fonts } = useTheme();
  const prettyLinks = useSettingsStore((state) => state.settings.prettyLinks);
  const root = useNotesStore((state) => state.root);
  const [linkError, setLinkError] = useState<string | null>(null);

  const openLink = useCallback(({ url }: { url: string }) => {
    Linking.openURL(url).catch((error: unknown) => {
      setLinkError(`Could not open link: ${error instanceof Error ? error.message : String(error)}`);
    });
  }, []);

  const renderLink = useCallback(({ url, label }: MarkdownLinkBlock) => {
    try {
      if (new URL(url).protocol !== 'https:') return undefined;
    } catch {
      return undefined;
    }
    return <LinkPreviewCard url={url} label={label} onPress={(link) => openLink({ url: link })} />;
  }, [openLink]);

  const resolveImageSource = useMemo(() => {
    let noteFolders: string[] | undefined;
    return async ({ url }: { url: string }) => {
      if (!root || !noteId || /^(?:[a-z][a-z0-9+.-]*:|\/)/i.test(url)) return undefined;
      try {
        noteFolders ??= getNoteFolders(root, noteId);
        return { uri: await resolveNoteImage(root.id, noteFolders, url) };
      } catch (error) {
        console.warn('Could not resolve note image', url, error);
        return { uri: '' };
      }
    };
  }, [root, noteId]);

  const renderers = useMemo(() => ({ link: renderLink }), [renderLink]);

  const contextMenuItems = useMemo(
    () => extraContextMenuEnabled && onEditSelectionInRaw ? [
      {
        text: 'Edit selection in raw',
        onPress: ({ selection }: { selection: MarkdownSelection }) => {
          onEditSelectionInRaw(selection);
        },
      },
    ] : [],
    [extraContextMenuEnabled, onEditSelectionInRaw],
  );

  const markdownStyle = useMemo(
    () => ({
      paragraph: {
        fontFamily: fonts.bodyLarge.fontFamily,
        fontSize: fonts.bodyLarge.fontSize,
        lineHeight: fonts.bodyLarge.lineHeight,
        color: colors.onSurface,
      },
      link: {
        color: colors.primary,
      },
      h1: { color: colors.onSurface },
      h2: { color: colors.onSurface },
      h3: { color: colors.onSurface },
      h4: { color: colors.onSurface },
      h5: { color: colors.onSurface },
      h6: { color: colors.onSurface },
      list: {
        color: colors.onSurface,
        bulletColor: colors.onSurfaceVariant,
        markerColor: colors.onSurfaceVariant,
      },
      blockquote: {
        color: colors.onSurfaceVariant,
        backgroundColor: colors.elevation.level1,
        borderColor: colors.outline,
        admonitions: {
          note: { color: colors.primary, backgroundColor: colors.elevation.level1 },
          tip: { color: colors.secondary, backgroundColor: colors.elevation.level1 },
          important: { color: colors.tertiary, backgroundColor: colors.elevation.level1 },
          warning: { color: colors.tertiary, backgroundColor: colors.elevation.level1 },
          caution: { color: colors.error, backgroundColor: colors.elevation.level1 },
        },
      },
      code: {
        color: colors.onPrimaryContainer,
        backgroundColor: colors.primaryContainer,
        borderColor: colors.outlineVariant,
      },
      codeBlock: {
        color: colors.onSurface,
        backgroundColor: colors.elevation.level1,
        borderColor: colors.outlineVariant,
        syntaxColors: {
          keyword: colors.primary,
          operator: colors.onSurface,
          punctuation: colors.onSurfaceVariant,
          string: colors.tertiary,
          number: colors.primary,
          constant: colors.primary,
          comment: colors.onSurfaceVariant,
          function: colors.tertiary,
          type: colors.secondary,
          variable: colors.onSurface,
          property: colors.primary,
          tag: colors.secondary,
          attribute: colors.primary,
          embedded: colors.onSurface,
        },
      },
      table: {
        color: colors.onSurface,
        headerTextColor: colors.onSurface,
        headerBackgroundColor: colors.elevation.level2,
        rowEvenBackgroundColor: colors.surface,
        rowOddBackgroundColor: colors.elevation.level1,
        borderColor: colors.outlineVariant,
      },
      taskList: {
        checkedColor: colors.primary,
        checkmarkColor: colors.onPrimary,
        borderColor: colors.outline,
        checkedTextColor: colors.onSurfaceVariant,
      },
      thematicBreak: { color: colors.outlineVariant },
      strikethrough: { color: colors.onSurfaceVariant },
      underline: { color: colors.onSurface },
      math: { color: colors.onSurface, backgroundColor: colors.elevation.level1 },
      inlineMath: { color: colors.onSurface },
      highlight: { color: colors.onTertiaryContainer, backgroundColor: colors.tertiaryContainer },
      spoiler: { color: colors.surfaceVariant },
    }),
    [colors, fonts.bodyLarge],
  );

  return (
    <>
      <EnrichedMarkdownText
        markdown={markdown}
        resolveImageSource={resolveImageSource}
        flavor="github"
        markdownStyle={markdownStyle}
        contextMenuItems={contextMenuItems}
        onLinkPress={openLink}
        renderers={prettyLinks ? renderers : undefined}
      />
      <Portal>
        <Snackbar visible={linkError !== null} onDismiss={() => setLinkError(null)}>
          {linkError ?? ''}
        </Snackbar>
      </Portal>
    </>
  );
}
