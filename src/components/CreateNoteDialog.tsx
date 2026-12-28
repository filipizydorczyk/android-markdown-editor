import { useState } from 'react';
import { KeyboardAvoidingView, View } from 'react-native';
import { Button, Dialog, HelperText, Portal, TextInput } from 'react-native-paper';

interface CreateNoteDialogProps {
  visible: boolean;
  /** Dialog heading, e.g. "New note" or "New folder". */
  title: string;
  onDismiss: () => void;
  /** Rejections are shown in the dialog and keep it open. */
  onCreate: (name: string) => Promise<void>;
}

export function CreateNoteDialog({ visible, title, onDismiss, onCreate }: CreateNoteDialogProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setName('');
    setError(null);
  };

  const dismiss = () => {
    reset();
    onDismiss();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onCreate(name);
      reset();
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
          <Dialog visible={visible} onDismiss={dismiss}>
            <Dialog.Title>{title}</Dialog.Title>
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
              <Button onPress={dismiss} disabled={submitting}>
                Cancel
              </Button>
              <Button onPress={() => void submit()} disabled={!name.trim() || submitting}>
                Create
              </Button>
            </Dialog.Actions>
          </Dialog>
        </View>
      </KeyboardAvoidingView>
    </Portal>
  );
}
