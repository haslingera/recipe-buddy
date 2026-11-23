import { X } from 'lucide-react-native';
import type { ComponentRef, Ref } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { IconButton, StepNumber, TextField } from '@/components/ui';
import { controlHeight, spacing } from '@/theme';

type Props = {
  number: number;
  value: string;
  onChangeText: (text: string) => void;
  onRemove: () => void;
  placeholder: string;
  label: string;
  removeLabel: string;
  autoFocus?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

const removeSize = 44;

/** One step in the form: its number, a text field that grows with the text, and a remove button. */
export function StepField({ number, value, onChangeText, onRemove, placeholder, label, removeLabel, autoFocus, ref }: Props) {
  return (
    <View style={styles.row}>
      {/* The number is centered on the first line of the field, however tall the field gets */}
      <View style={styles.number}>
        <StepNumber number={number} />
      </View>
      <TextField
        ref={ref}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        multiline
        maxLines={5}
        autoFocus={autoFocus}
        containerStyle={styles.field}
      />
      <View style={styles.remove}>
        <IconButton icon={X} tone="muted" label={removeLabel} onPress={onRemove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  number: { marginTop: (controlHeight - StepNumber.size) / 2 },
  field: { flex: 1 },
  remove: { marginTop: (controlHeight - removeSize) / 2 },
});
