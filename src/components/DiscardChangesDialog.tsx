import { Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';

interface DiscardChangesDialogProps {
  visible: boolean;
  onDismiss: () => void;
  onConfirm: () => void;
}

export function DiscardChangesDialog({
  visible,
  onDismiss,
  onConfirm,
}: DiscardChangesDialogProps) {
  const theme = useTheme();

  return (
    <Portal>
      <Dialog visible={visible} onDismiss={onDismiss}>
        <Dialog.Title>Discard changes?</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">
            You have unsaved changes. Are you sure you want to leave this note?
          </Text>
        </Dialog.Content>
        <Dialog.Actions>
          <Button onPress={onDismiss}>Stay</Button>
          <Button textColor={theme.colors.error} onPress={onConfirm}>
            Leave
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
