import { X } from 'lucide-react-native';
import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton, StepNumber, TextField, type TextFieldRef } from '@/components/ui';
import { hoverGroup } from '@/components/ui/interaction';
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
  /** Enter in the field. Shift+Enter still starts a new line. */
  onSubmit: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  ref?: Ref<TextFieldRef>;
};

/** One step in the form: its number, a text field that grows with the text, and a remove button. */
export function StepField({ number, value, onChangeText, onRemove, placeholder, label, removeLabel, autoFocus, onSubmit, onFocus, onBlur, ref }: Props) {
  return (
    <View {...hoverGroup.row('field')} style={styles.row}>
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
        // Enter ends the step; Shift+Enter (web) makes a new line inside it
        onEnter={onSubmit}
        returnKeyType="next"
        onFocus={onFocus}
        onBlur={onBlur}
        containerStyle={styles.field}
      />
      <View {...hoverGroup.trailing} style={styles.remove}>
        <IconButton icon={X} tone="muted" label={removeLabel} onPress={onRemove} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  number: { marginTop: (controlHeight - StepNumber.size) / 2 },
  field: { flex: 1 },
  remove: { marginTop: (controlHeight - IconButton.size) / 2 },
});
