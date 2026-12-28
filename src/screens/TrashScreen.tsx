import { useFocusEffect } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCallback, useState } from 'react';
import { Alert, FlatList, StyleSheet } from 'react-native';
import { ActivityIndicator, Appbar, List, Text, useTheme } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { TrashNoteDialog } from '../components/TrashNoteDialog';
import type { RootStackParamList } from '../navigation/types';
import type { TrashNote } from '../model/trash';
import { useTrashStore } from '../stores/useTrashStore';

type TrashScreenProps = NativeStackScreenProps<RootStackParamList, 'Trash'>;

export function TrashScreen({ navigation }: TrashScreenProps) {
  const items = useTrashStore((state) => state.items);
  const isLoaded = useTrashStore((state) => state.isLoaded);
  const error = useTrashStore((state) => state.error);
  const pruneExpired = useTrashStore((state) => state.pruneExpired);
  const [selectedNote, setSelectedNote] = useState<TrashNote | null>(null);
  const theme = useTheme();

  useFocusEffect(useCallback(() => {
    void pruneExpired().catch((error: unknown) => {
      Alert.alert('Could not update trash', error instanceof Error ? error.message : String(error));
    });
  }, [pruneExpired]));

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Appbar.Header style={{ backgroundColor: theme.colors.background }}>
        <Appbar.BackAction onPress={() => navigation.goBack()} />
        <Appbar.Content title="Trash" />
      </Appbar.Header>
      {!isLoaded ? (
        <ActivityIndicator style={styles.notice} accessibilityLabel="Loading trash" />
      ) : error ? (
        <Text style={[styles.notice, { color: theme.colors.error }]}>{error}</Text>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item, index) => `${item.url}:${item.expiry}:${index}`}
          renderItem={({ item }) => (
            <List.Item
              title={item.filename}
              description={`Expires ${new Date(item.expiry).toLocaleDateString()}`}
              left={(props) => <List.Icon {...props} icon="file-document-outline" />}
              onPress={() => setSelectedNote(item)}
            />
          )}
          ListEmptyComponent={
            <Text variant="bodyMedium" style={styles.notice}>Trash is empty.</Text>
          }
        />
      )}
      {selectedNote && (
        <TrashNoteDialog note={selectedNote} onDismiss={() => setSelectedNote(null)} />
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
