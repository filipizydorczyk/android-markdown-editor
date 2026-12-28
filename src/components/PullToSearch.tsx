import { type ReactNode, useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  StyleSheet,
  View,
} from 'react-native';
import {
  GestureDetector,
  type NativeGesture,
  usePanGesture,
} from 'react-native-gesture-handler';
import { Icon, useTheme } from 'react-native-paper';

import type { SearchResult } from '../stores/useSearchStore';
import { CommandPalette, type CommandKey } from './CommandPalette';

const CAPTURE_DISTANCE = 8;
const FAIL_HORIZONTAL_DISTANCE = 20;
const SEARCH_THRESHOLD = 60;
const RELOAD_THRESHOLD = 150;
const MAX_INDICATOR_HEIGHT = 72;

type Stage = 'idle' | 'search' | 'reload';

export interface PullScrollProps {
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void;
  scrollEventThrottle: number;
  // Receives the list's native gesture so the pull can block it while active.
  onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER: (gesture: NativeGesture) => void;
}

interface PullToSearchProps {
  children: (scrollProps: PullScrollProps) => ReactNode;
  onCommand: (key: CommandKey) => void;
  query: string;
  onQueryChange: (query: string) => void;
  searchResults: SearchResult[];
  onOpenSearchResult: (id: string) => void;
  onFullSearch: (query: string) => void;
}

function stageFor(distance: number): Stage {
  if (distance >= RELOAD_THRESHOLD) {
    return 'reload';
  }
  if (distance >= SEARCH_THRESHOLD) {
    return 'search';
  }
  return 'idle';
}

export function PullToSearch({
  children,
  onCommand,
  query,
  onQueryChange,
  searchResults,
  onOpenSearchResult,
  onFullSearch,
}: PullToSearchProps) {
  const theme = useTheme();
  const [atTop, setAtTop] = useState(true);
  const [scrollGesture, setScrollGesture] = useState<NativeGesture | null>(
    null,
  );
  const [distance, setDistance] = useState(0);
  const [paletteOpen, setPaletteOpen] = useState(false);

  const stage = stageFor(distance);
  const indicatorHeight = Math.min(distance * 0.5, MAX_INDICATOR_HEIGHT);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setAtTop(event.nativeEvent.contentOffset.y <= 0);
  };

  const finishPull = (dy: number) => {
    const finalStage = stageFor(dy);
    if (finalStage === 'reload') {
      onCommand('refresh');
    } else if (finalStage === 'search') {
      setPaletteOpen(true);
    }
    setDistance(0);
  };

  // Only a downward pull that starts at the top activates; once active it blocks
  // the list's native scroll, so the list cannot take the touch mid-pull.
  const pan = usePanGesture({
    enabled: atTop,
    activeOffsetY: CAPTURE_DISTANCE,
    failOffsetX: [-FAIL_HORIZONTAL_DISTANCE, FAIL_HORIZONTAL_DISTANCE],
    block: scrollGesture ?? undefined,
    onUpdate: (event) => setDistance(Math.max(0, event.translationY)),
    onDeactivate: (event) => finishPull(event.translationY),
  });

  return (
    <GestureDetector gesture={pan}>
      <View style={styles.container}>
        <View
          style={[
            styles.content,
            { transform: [{ translateY: indicatorHeight }] },
          ]}
        >
          {children({
            onScroll,
            scrollEventThrottle: 16,
            onGestureUpdate_CAN_CAUSE_INFINITE_RERENDER: setScrollGesture,
          })}
        </View>
        {distance > 8 && (
          <View
            pointerEvents="none"
            style={[
              styles.indicator,
              {
                height: indicatorHeight,
                backgroundColor: theme.colors.surfaceVariant,
              },
            ]}
          >
            {stage !== 'idle' && (
              <Icon
                source={stage === 'reload' ? 'reload' : 'magnify'}
                size={24}
                color={theme.colors.onSurfaceVariant}
              />
            )}
          </View>
        )}
        <CommandPalette
          visible={paletteOpen}
          onDismiss={() => setPaletteOpen(false)}
          onCommand={onCommand}
          query={query}
          onQueryChange={onQueryChange}
          searchResults={searchResults}
          onOpenSearchResult={onOpenSearchResult}
          onFullSearch={onFullSearch}
        />
      </View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: 'hidden',
  },
  content: {
    flex: 1,
  },
  indicator: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    zIndex: 1,
  },
});
