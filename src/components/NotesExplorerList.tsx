import { type ComponentProps, type ComponentRef, useCallback, useEffect, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { FlatList } from 'react-native-gesture-handler';
import { Text } from 'react-native-paper';

import {
  type Entry,
  getAllNotes,
  getPinnedNotes,
  getRecentNotes,
  isDirectory,
  sortEntries,
} from '../utils/notes';
import { usePinnedStore } from '../stores/usePinnedStore';
import type { ItemRect } from '../utils/anchoredPlacement';
import { EntryRow } from './EntryRow';
import { NoteCarousel } from './NoteCarousel';
import { NotesNotice } from './NotesNotice';
import type { PullScrollProps } from './PullToSearch';

interface NotesExplorerListProps {
  topLevel: Entry[];
  currentEntries: Entry[];
  isRoot: boolean;
  notice: ComponentProps<typeof NotesNotice> | null;
  selectedIds: string[];
  scrollProps: PullScrollProps;
  onOpenEntry: (entry: Entry) => void;
  onOpenNote: (id: string) => void;
  onRename: (id: string) => void;
  onRemoveNote: (id: string) => void;
  onToggleSelected: (id: string) => void;
  onHoldSelect: (id: string) => void;
  onAnchorChange: (anchor: { id: string; rect: ItemRect }) => void;
}

export function NotesExplorerList({
  topLevel,
  currentEntries,
  isRoot,
  notice,
  selectedIds,
  scrollProps,
  onOpenEntry,
  onOpenNote,
  onRename,
  onRemoveNote,
  onToggleSelected,
  onHoldSelect,
  onAnchorChange,
}: NotesExplorerListProps) {
  const entries = useMemo(() => sortEntries(currentEntries), [currentEntries]);
  const pinnedUrls = usePinnedStore((state) => state.pinned);
  const pinnedUrlSet = useMemo(() => new Set(pinnedUrls), [pinnedUrls]);
  const allNotes = useMemo(() => getAllNotes(topLevel), [topLevel]);
  const recentNotes = useMemo(() => getRecentNotes(allNotes), [allNotes]);
  const pinnedNotes = useMemo(() => getPinnedNotes(allNotes, pinnedUrls), [allNotes, pinnedUrls]);
  const rowNodes = useRef(new Map<string, ComponentRef<typeof View>>());
  const measuredId = useRef<string | null>(null);
  const singleSelectedId = selectedIds.length === 1 ? selectedIds[0] : null;

  const registerRowNode = useCallback((id: string, node: ComponentRef<typeof View> | null) => {
    if (node) rowNodes.current.set(id, node);
    else rowNodes.current.delete(id);
  }, []);

  const measureAnchor = useCallback(
    (id: string) =>
      rowNodes.current.get(id)?.measureInWindow((x, y, width, height) => {
        measuredId.current = id;
        onAnchorChange({ id, rect: { x, y, width, height } });
      }),
    [onAnchorChange],
  );

  useEffect(() => {
    if (singleSelectedId) {
      measureAnchor(singleSelectedId);
    }
  }, [singleSelectedId, measureAnchor]);

  const renderItem = useCallback(
    ({ item }: { item: Entry }) => (
      <EntryRow
        entry={item}
        pinned={!isDirectory(item) && pinnedUrlSet.has(item.id)}
        selected={selectedIds.includes(item.id)}
        selectionMode={selectedIds.length > 0}
        onToggle={onToggleSelected}
        onOpen={onOpenEntry}
        onHold={onHoldSelect}
        registerNode={registerRowNode}
      />
    ),
    [onHoldSelect, onOpenEntry, onToggleSelected, pinnedUrlSet, registerRowNode, selectedIds],
  );

  return (
    <FlatList
      {...scrollProps}
      onScroll={(event) => {
        scrollProps.onScroll(event);
        if (measuredId.current) {
          measureAnchor(measuredId.current);
        }
      }}
      style={styles.list}
      data={notice ? [] : entries}
      keyExtractor={(entry) => entry.id}
      contentContainerStyle={styles.listContent}
      ListHeaderComponent={
        !notice ? (
          <>
            {isRoot && (
              <>
                <NoteCarousel
                  title="Recent notes"
                  notes={recentNotes}
                  onPressNote={onOpenNote}
                  onEditNote={onRename}
                  onRemoveNote={onRemoveNote}
                />
                <NoteCarousel
                  title="Pinned notes"
                  notes={pinnedNotes}
                  onPressNote={onOpenNote}
                  onEditNote={onRename}
                  onRemoveNote={onRemoveNote}
                />
                <Text variant="titleMedium" style={styles.sectionTitle}>
                  Folders and notes
                </Text>
              </>
            )}
          </>
        ) : undefined
      }
      ListEmptyComponent={
        notice ? (
          <NotesNotice {...notice} />
        ) : (
          <Text variant="bodyMedium" style={styles.empty}>
            This folder is empty.
          </Text>
        )
      }
      renderItem={renderItem}
    />
  );
}

const styles = StyleSheet.create({
  list: {
    flex: 1,
  },
  listContent: {
    paddingBottom: 24,
  },
  sectionTitle: {
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 4,
  },
  empty: {
    paddingHorizontal: 16,
    paddingTop: 24,
    opacity: 0.6,
  },
});
