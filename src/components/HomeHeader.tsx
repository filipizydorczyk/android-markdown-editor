import { Fragment } from 'react';
import { StyleSheet, View } from 'react-native';
import { ActivityIndicator, Appbar, ProgressBar, useTheme } from 'react-native-paper';

import { AppBrand } from './AppBrand';

interface HomeHeaderProps {
  isRoot: boolean;
  isUpdating: boolean;
  title?: string;
  onBack: () => void;
  onSettings: () => void;
  onTrash: () => void;
}

export function HomeHeader({
  isRoot,
  isUpdating,
  title,
  onBack,
  onSettings,
  onTrash,
}: HomeHeaderProps) {
  const theme = useTheme();

  return (
    <Fragment>
      <Appbar.Header statusBarHeight={0} style={{ backgroundColor: theme.colors.background }}>
        {!isRoot && <Appbar.BackAction onPress={onBack} />}
        <AppBrand />
        <Appbar.Content title={title ?? 'Notes'} />
        {isUpdating ? (
          <View style={styles.actionSlot} accessibilityLabel="Updating notes">
            <ActivityIndicator size={20} color={theme.colors.onSurface} />
          </View>
        ) : (
          <Appbar.Action icon="check" onPress={() => {}} />
        )}
        <Appbar.Action icon="trash-can-outline" accessibilityLabel="Open trash" onPress={onTrash} />
        <Appbar.Action icon="cog-outline" accessibilityLabel="Open settings" onPress={onSettings} />
      </Appbar.Header>
      <ProgressBar indeterminate visible={isUpdating} />
    </Fragment>
  );
}

const styles = StyleSheet.create({
  actionSlot: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
