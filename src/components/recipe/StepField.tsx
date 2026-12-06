import type { ReactNode, Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { IconButton, TextField, type TextFieldRef } from '@/components/ui';
import { XIcon } from '@/components/ui/icons';
import { hoverGroup } from '@/components/ui/interaction';
import { spacing } from '@/theme';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  /** Removes the step. Left out for the only step, which then has no remove button. */
  onRemove?: () => void;
  placeholder: string;
  /** The step's number, shown inside the field. */
  number: number;
  /** Accessible name of the field, e.g. "Step 1". */
  label: string;
  removeLabel: string;
  /** The handle that drags the step, once there is more than one. */
  handle?: ReactNode;
  autoFocus?: boolean;
  /** A quiet message under the field. */
  note?: string | null;
  /** A line inside the field under the text, e.g. the ingredients the step uses. */
  footer?: ReactNode;
  /** A tap anywhere on the footer, under its hairline: never into the text there. */
  onFooterPress?: () => void;
  /** Enter in the field. Shift+Enter still starts a new line. */
  onSubmit: () => void;
  /** Backspace in the empty field. Says whether it did something, e.g. moved to the step before. */
  onBackspaceEmpty?: () => boolean;
  onFocus?: () => void;
  onBlur?: (event: unknown) => void;
  ref?: Ref<TextFieldRef>;
};

/**
 * One step in the form: a field that grows with the text and never scrolls, with the step's number inside at the left
 * and its remove button inside at the right (with a mouse it shows on hover or keyboard focus, on touch always). No
 * label above, so the first step starts level with the ingredient line beside it.
 */
export function StepField({ value, onChangeText, onRemove, placeholder, number, label, removeLabel, handle, autoFocus, note, footer, onFooterPress, onSubmit, onBackspaceEmpty, onFocus, onBlur, ref }: Props) {
  return (
    <View {...hoverGroup.row('field')}>
      <TextField
        ref={ref}
        accessibilityLabel={label}
        leading={String(number)}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        note={note ?? null}
        footer={footer}
        onFooterPress={onFooterPress}
        multiline
        autoFocus={autoFocus}
        // Enter ends the step; Shift+Enter (web) makes a new line inside it
        onEnter={onSubmit}
        returnKeyType="next"
        onKeyPress={(event) => {
          // A held-down key stops at the empty step instead of running on through the ones before
          const { repeat } = event.nativeEvent as { repeat?: boolean };
          if (event.nativeEvent.key !== 'Backspace' || repeat || value) return;
          // On the web the key would otherwise also delete the last character of the step it moves to
          if (onBackspaceEmpty?.()) event.preventDefault();
        }}
        onFocus={onFocus}
        onBlur={onBlur}
        trailing={
          onRemove || handle ? (
            <View {...hoverGroup.reveal} style={styles.actions}>
              {onRemove ? <IconButton size="small" icon={XIcon} tone="muted" label={removeLabel} onPress={onRemove} /> : null}
              {handle}
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: spacing.xs },
});
