import { X } from 'lucide-react-native';
import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton, TextField, type TextFieldRef } from '@/components/ui';
import { hoverGroup } from '@/components/ui/interaction';
import { controlMetrics } from '@/components/ui/size';
import { controlHeight, spacing } from '@/theme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  onRemove: () => void;
  placeholder: string;
  /** "Step 1": shown above the field like any other label. */
  label: string;
  removeLabel: string;
  autoFocus?: boolean;
  /** Enter in the field. Shift+Enter still starts a new line. */
  onSubmit: () => void;
  onFocus?: () => void;
  onBlur?: () => void;
  ref?: Ref<TextFieldRef>;
};

/** One step in the form: a field with its label ("Step 1") above, that grows with the text, and a remove button beside it. */
export function StepField({ value, onChangeText, onRemove, placeholder, label, removeLabel, autoFocus, onSubmit, onFocus, onBlur, ref }: Props) {
  return (
    <View {...hoverGroup.row('field')} style={styles.row}>
      <TextField
        ref={ref}
        label={label}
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
      <View style={styles.remove}>
        <IconButton icon={X} tone="muted" size="small" label={removeLabel} onPress={onRemove} />
      </View>
    </View>
  );
}

const small = controlMetrics('small');

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.s },
  field: { flex: 1 },
  // Centered on the first line of the input, below the label; reaching out by the empty space around the icon, so the
  // icon itself ends on the content's right edge, in line with the other fields
  remove: { marginTop: TextField.labelOffset + (controlHeight - small.height) / 2, marginEnd: -(small.height - small.icon) / 2 },
});
