import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FlatList, StyleSheet } from 'react-native';
import { ActivityIndicator, Appbar, List, Text, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { RootStackParamList } from '../navigation/types';
import { useSearchStore } from '../stores/useSearchStore';

type SearchResultsScreenProps = NativeStackScreenProps<RootStackParamList, 'SearchResults'>;

export function SearchResultsScreen({ navigation, route }: SearchResultsScreenProps) {
  const isFullSearching = useSearchStore((state) => state.isFullSearching);
  const fullSearchResults = useSearchStore((state) => state.fullSearchResults);
  const error = useSearchStore((state) => state.fullSearchError);
  const indexError = useSearchStore((state) => state.indexError);
  const isIndexing = useSearchStore((state) => state.isIndexing);
  const theme = useTheme();

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Appbar.Header style={{ backgroundColor: theme.colors.background }}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title={`Search: ${route.params.query}`} />
      </Appbar.Header>
      {indexError ? (
        <Text style={[styles.notice, { color: theme.colors.error }]}>
          Search index could not be updated: {indexError}
        </Text>
      ) : isIndexing ? (
        <Text style={styles.notice}>Updating search index in the background. Results may be incomplete.</Text>
      ) : null}
      {isFullSearching ? (
        <ActivityIndicator style={styles.notice} accessibilityLabel="Searching notes" />
      ) : error ? (
        <Text style={[styles.notice, { color: theme.colors.error }]}>{error}</Text>
      ) : (
        <FlatList
          data={fullSearchResults}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <List.Item
              title={item.name}
              description={item.description.replace(/\s+/g, ' ').trim()}
              descriptionNumberOfLines={0}
              left={(props) => <List.Icon {...props} icon="file-document-outline" />}
              onPress={() => navigation.navigate('Note', { noteId: item.id })}
            />
          )}
          ListEmptyComponent={
            <Text variant="bodyMedium" style={styles.notice}>No files found.</Text>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  notice: {
    margin: 24,
  },
});
