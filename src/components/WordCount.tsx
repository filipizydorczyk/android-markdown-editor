import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

type WordCountProps = {
  markdown: string;
};

export function WordCount({ markdown }: WordCountProps) {
  const { colors } = useTheme();
  const countWords = (text: string): number =>
    (text.match(/\S+/gu) ?? []).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
  const count = countWords(markdown);

  return (
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <Text variant="labelSmall" style={{ color: colors.onSurfaceVariant }}>
        {count} {count === 1 ? 'word' : 'words'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
});
