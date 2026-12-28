import { Image, StyleSheet } from 'react-native';

export function AppBrand() {
  return (
    <Image
      source={require('../../assets/icon.png')}
      accessibilityIgnoresInvertColors
      style={styles.icon}
    />
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 32,
    height: 32,
    marginHorizontal: 8,
    borderRadius: 8,
  },
});
