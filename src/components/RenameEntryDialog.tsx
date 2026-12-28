import { useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, TextInput } from 'react-native-paper';

interface RenameEntryDialogProps {
  visible: boolean;
  /** Name shown when the dialog opens. */
  initialName: string;
  onDismiss: () => void;
  /** Rejections are shown in the dialog and keep it open. */
  onRename: (name: string) => Promise<void>;
}

export function RenameEntryDialog({
  visible,
  initialName,
  onDismiss,
  onRename,
}: RenameEntryDialogProps) {
  const [name, setName] = useState(initialName);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [wasVisible, setWasVisible] = useState(visible);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setName(initialName);
      setError(null);
    }
  }

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onRename(name);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Portal>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} pointerEvents="box-none">
        <View style={{ flex: 1 }} pointerEvents="box-none">
          <Dialog visible={visible} onDismiss={onDismiss}>
            <Dialog.Title>Rename</Dialog.Title>
            <Dialog.Content>
              <TextInput
                mode="outlined"
                label="Name"
                value={name}
                onChangeText={setName}
                onSubmitEditing={() => void submit()}
                returnKeyType="done"
                autoFocus
                disabled={submitting}
              />
              <HelperText type="error" visible={error !== null}>
                {error}
              </HelperText>
            </Dialog.Content>
            <Dialog.Actions>
              <Button onPress={onDismiss} disabled={submitting}>
                Cancel
              </Button>
              <Button onPress={() => void submit()} disabled={!name.trim() || submitting}>
                Save
              </Button>
            </Dialog.Actions>
          </Dialog>
        </View>
      </KeyboardAvoidingView>
    </Portal>
  );
}
