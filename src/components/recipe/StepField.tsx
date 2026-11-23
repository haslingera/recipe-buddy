import { X } from 'lucide-react-native';
import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton, Text, TextField, type TextFieldRef } from '@/components/ui';
import { hoverGroup } from '@/components/ui/interaction';
import { controlMetrics } from '@/components/ui/size';
import { spacing } from '@/theme';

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

/** One step in the form: "Step 1" with its remove button, and a text field below that grows with the text. */
export function StepField({ value, onChangeText, onRemove, placeholder, label, removeLabel, autoFocus, onSubmit, onFocus, onBlur, ref }: Props) {
  return (
    <View {...hoverGroup.row('field')} style={styles.step}>
      <View style={styles.header}>
        <Text variant="label">{label}</Text>
        <View {...hoverGroup.trailing}>
          <IconButton icon={X} tone="muted" size="small" label={removeLabel} onPress={onRemove} />
        </View>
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
      />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: spacing.xs },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: controlMetrics('small').height },
});
