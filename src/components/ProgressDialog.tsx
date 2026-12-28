import { StyleSheet } from 'react-native';
import { ActivityIndicator, Dialog, Portal, Text } from 'react-native-paper';

interface ProgressDialogProps {
  visible: boolean;
  text: string;
}

export function ProgressDialog({ visible, text }: ProgressDialogProps) {
  return (
    <Portal>
      <Dialog visible={visible} dismissable={false}>
        <Dialog.Content style={styles.content}>
          <ActivityIndicator />
          <Text variant="bodyLarge">{text}</Text>
        </Dialog.Content>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
});
