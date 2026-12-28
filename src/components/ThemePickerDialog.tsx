import { Button, Dialog, Portal, RadioButton, Text } from 'react-native-paper';

import { themeLabels, type ThemeMode } from '../model/settings';

const modes: ThemeMode[] = ['system', 'light', 'dark'];

interface ThemePickerDialogProps {
  visible: boolean;
  mode: ThemeMode;
  saving: boolean;
  onSelect: (mode: ThemeMode) => void;
  onDismiss: () => void;
}

export function ThemePickerDialog({ visible, mode, saving, onSelect, onDismiss }: ThemePickerDialogProps) {
  return (
    <Portal>
      <Dialog visible={visible} dismissable={!saving} onDismiss={onDismiss}>
        <Dialog.Title>App theme</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">System follows your device appearance. Only colors change.</Text>
        </Dialog.Content>
        {modes.map((value) => (
          <RadioButton.Item
            key={value}
            value={value}
            label={themeLabels[value]}
            status={mode === value ? 'checked' : 'unchecked'}
            disabled={saving}
            onPress={() => onSelect(value)}
          />
        ))}
        <Dialog.Actions>
          <Button disabled={saving} onPress={onDismiss}>Cancel</Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}
