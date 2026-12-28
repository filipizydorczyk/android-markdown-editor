import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Button, Dialog, IconButton, Surface, Text, TextInput, useTheme } from 'react-native-paper';
import {
  EnrichedMarkdownTextInput,
  type EnrichedMarkdownTextInputInstance,
  type HeadingLevel,
  type StyleState,
} from 'react-native-enriched-markdown';

import { containsPossibleImage } from '../utils/markdownImages';
import { WordCount } from './WordCount';

type MarkdownEditorProps = {
  initialMarkdown: string;
  onChange: (markdown: string) => void;
};

type ToolbarItem = {
  key: string;
  label: string;
  icon: string;
  selected?: boolean;
  command?: (editor: EnrichedMarkdownTextInputInstance) => void;
  onPress?: () => void;
};

export function MarkdownEditor({ initialMarkdown, onChange }: MarkdownEditorProps) {
  const { colors, fonts } = useTheme();
  const editorRef = useRef<EnrichedMarkdownTextInputInstance>(null);
  const [styleState, setStyleState] = useState<StyleState>();
  const [linkDialogVisible, setLinkDialogVisible] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [imageWarningVisible, setImageWarningVisible] = useState(
    () => containsPossibleImage(initialMarkdown),
  );

  const headingLevels: HeadingLevel[] = [1, 2, 3];

  const toolbarItems: ToolbarItem[] = [
    {
      key: 'bold',
      label: 'Bold',
      icon: 'format-bold',
      selected: styleState?.bold.isActive,
      command: (editor) => editor.toggleBold(),
    },
    {
      key: 'italic',
      label: 'Italic',
      icon: 'format-italic',
      selected: styleState?.italic.isActive,
      command: (editor) => editor.toggleItalic(),
    },
    {
      key: 'underline',
      label: 'Underline',
      icon: 'format-underline',
      selected: styleState?.underline.isActive,
      command: (editor) => editor.toggleUnderline(),
    },
    {
      key: 'strikethrough',
      label: 'Strikethrough',
      icon: 'format-strikethrough',
      selected: styleState?.strikethrough.isActive,
      command: (editor) => editor.toggleStrikethrough(),
    },
    ...headingLevels.map((level) => ({
      key: `heading-${level}`,
      label: `Heading ${level}`,
      icon: `format-header-${level}`,
      selected: styleState?.heading.isActive && styleState.heading.level === level,
      command: (editor: EnrichedMarkdownTextInputInstance) => editor.toggleHeading(level),
    })),
    {
      key: 'unordered-list',
      label: 'Bulleted list',
      icon: 'format-list-bulleted',
      selected: styleState?.unorderedList.isActive,
      command: (editor) => editor.toggleUnorderedList(),
    },
    {
      key: 'ordered-list',
      label: 'Numbered list',
      icon: 'format-list-numbered',
      selected: styleState?.orderedList.isActive,
      command: (editor) => editor.toggleOrderedList(),
    },
    {
      key: 'outdent',
      label: 'Outdent',
      icon: 'format-indent-decrease',
      command: (editor) => editor.outdentList(),
    },
    {
      key: 'indent',
      label: 'Indent',
      icon: 'format-indent-increase',
      command: (editor) => editor.indentList(),
    },
    styleState?.link.isActive
      ? {
          key: 'remove-link',
          label: 'Remove link',
          icon: 'link-variant-off',
          selected: true,
          command: (editor) => editor.removeLink(),
        }
      : {
          key: 'add-link',
          label: 'Add link',
          icon: 'link-variant',
          onPress: () => {
            setLinkUrl('');
            setLinkDialogVisible(true);
          },
        },
  ];

  const confirmLink = () => {
    const url = linkUrl.trim();
    if (url) {
      editorRef.current?.setLink(url);
    }
    setLinkDialogVisible(false);
  };

  const markdownStyle = useMemo(() => ({
    h1: { color: colors.onSurface },
    h2: { color: colors.onSurface },
    h3: { color: colors.onSurface },
    h4: { color: colors.onSurface },
    h5: { color: colors.onSurface },
    h6: { color: colors.onSurface },
    link: { color: colors.primary },
    spoiler: { color: colors.onSurface, backgroundColor: colors.surfaceVariant },
  }), [colors]);

  return (
    <View style={styles.container}>
      <EnrichedMarkdownTextInput
        ref={editorRef}
        defaultValue={initialMarkdown}
        onChangeMarkdown={onChange}
        onChangeState={setStyleState}
        markdownStyle={markdownStyle}
        multiline
        style={[
          styles.input,
          {
            color: colors.onSurface,
            fontFamily: fonts.bodyLarge.fontFamily,
            fontSize: fonts.bodyLarge.fontSize,
            lineHeight: fonts.bodyLarge.lineHeight,
          },
        ]}
        cursorColor={colors.primary}
        selectionColor={colors.primaryContainer}
      />

      {imageWarningVisible && (
        <Surface
          elevation={3}
          style={[styles.imageWarning, { backgroundColor: colors.errorContainer }]}
        >
          <Text
            variant="bodyMedium"
            accessibilityLiveRegion="polite"
            style={[styles.imageWarningText, { color: colors.onErrorContainer }]}
          >
            This note may contain images. Editing here can remove them. Switch to Raw mode to edit
            safely.
          </Text>
          <IconButton
            icon="close"
            iconColor={colors.onErrorContainer}
            accessibilityLabel="Dismiss image warning"
            onPress={() => setImageWarningVisible(false)}
          />
        </Surface>
      )}

      <WordCount markdown={initialMarkdown} />
      <View
        style={[
          styles.toolbar,
          { backgroundColor: colors.elevation.level2, borderTopColor: colors.outlineVariant },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="always"
          contentContainerStyle={styles.toolbarContent}
        >
          {toolbarItems.map((item) => (
            <IconButton
              key={item.key}
              icon={item.icon}
              accessibilityLabel={item.label}
              selected={item.selected}
              onPress={() => {
                if (item.onPress) {
                  item.onPress();
                } else if (item.command && editorRef.current) {
                  item.command(editorRef.current);
                }
              }}
            />
          ))}
        </ScrollView>
      </View>

      <Dialog visible={linkDialogVisible} onDismiss={() => setLinkDialogVisible(false)}>
        <Dialog.Title>Add link</Dialog.Title>
        <Dialog.Content>
          <TextInput
            label="URL"
            value={linkUrl}
            onChangeText={setLinkUrl}
            keyboardType="url"
            autoCapitalize="none"
            autoCorrect={false}
            autoFocus
            onSubmitEditing={confirmLink}
          />
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={() => setLinkDialogVisible(false)}>Cancel</Button>
          <Button onPress={confirmLink}>Apply</Button>
        </Dialog.Actions>
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  input: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  imageWarning: {
    position: 'absolute',
    top: 8,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    paddingLeft: 16,
  },
  imageWarningText: {
    flex: 1,
    paddingVertical: 12,
  },
  toolbar: {
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toolbarContent: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
});
