import { useCallback, useLayoutEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Platform, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type ViewStyle } from 'react-native';

import { colors, controlHeight, fonts, radius, textStyles } from '@/theme';

import { keyOf, noAutofill } from './interaction';
import { Text } from './Text';

/** What a ref to a TextField gives, e.g. to focus it. */
export type TextFieldRef = ComponentRef<typeof TextInput>;
type Input = TextFieldRef;

const lineHeight = 22;
const labelGap = 6;
const border = 1.5;
// Vertical padding that makes one line exactly controlHeight tall, so a single line sits centered
const verticalPadding = (controlHeight - 2 * border - lineHeight) / 2;

type Props = TextInputProps & {
  /** Shown above the field. Without it, pass accessibilityLabel instead. */
  label?: string;
  /** A quiet note beside the label, e.g. "optional". */
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  /** Multiline only: the field is at least this many lines tall (default 1) and grows as you type. */
  minLines?: number;
  /** Multiline only: the field stops growing here and scrolls. */
  maxLines?: number;
  /** A unit at the right end inside the field, e.g. "min". Single-line fields only. */
  suffix?: string;
  /** Whole numbers only: anything else is dropped as it is typed, and phones show the number keypad. */
  numeric?: boolean;
  /** Enter calls this. In a multiline field Shift+Enter still starts a new line (web). */
  onEnter?: () => void;
  ref?: Ref<Input>;
};

function heightFor(lines: number) {
  return lines * lineHeight + 2 * (verticalPadding + border);
}

export function TextField({ label, hint, suffix, multiline, minLines = 1, maxLines, numeric, onEnter, containerStyle, style, ref, onLayout, onKeyPress, onChangeText, ...props }: Props) {
  const input = useRef<Input>(null);
  const [width, setWidth] = useState(0);

  const setRefs = useCallback(
    (node: Input | null) => {
      input.current = node;
      if (typeof ref === 'function') ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // iOS and Android grow a multiline field with its text by themselves. A web textarea doesn't, so it is measured:
  // shrink it, then set it to the height of its content. The max height in the style makes it scroll beyond that.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !multiline) return;
    const element = input.current as unknown as HTMLTextAreaElement | null;
    if (!element?.style) return;
    element.style.height = 'auto';
    // The border the screen really draws: a 1.5px border is 1px on a normal screen
    element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
  }, [multiline, props.value, width]);

  return (
    <View style={[styles.field, containerStyle]}>
      {label ? (
        <View style={styles.labelRow}>
          <Text variant="label">{label}</Text>
          {hint ? <Text variant="hint">{hint}</Text> : null}
        </View>
      ) : null}
      <View>
        <TextInput
          ref={setRefs}
          accessibilityLabel={label}
          placeholderTextColor={colors.muted}
          multiline={multiline}
          // A web textarea is two rows tall by default; this makes it start at minLines and grow from there
          numberOfLines={multiline ? minLines : undefined}
          onLayout={(event) => {
            setWidth(event.nativeEvent.layout.width);
            onLayout?.(event);
          }}
          style={[
            styles.input,
            multiline && { minHeight: heightFor(minLines), textAlignVertical: 'top' },
            multiline && maxLines ? { maxHeight: heightFor(maxLines) } : null,
            suffix ? styles.withSuffix : null,
            style,
          ]}
          {...noAutofill}
          {...props}
          onChangeText={numeric && onChangeText ? (text) => onChangeText(text.replace(/\D/g, '')) : onChangeText}
          {...(numeric ? { keyboardType: 'number-pad' as const, inputMode: 'numeric' as const } : {})}
          {...(Platform.OS === 'web'
            ? {
                // A web textarea adds a line on Enter and ignores submitBehavior, so Enter is caught here; and a key
                // that can't be part of a number is stopped before it is inserted, not taken out afterwards
                onKeyPress: (event: Parameters<NonNullable<Props['onKeyPress']>>[0]) => {
                  // Cmd/Ctrl+Enter is for saving the form, not for this field
                  const { key, shift, mod } = keyOf(event);
                  if (numeric && key.length === 1 && !mod && !/\d/.test(key)) {
                    event.preventDefault();
                  } else if (onEnter && key === 'Enter' && !shift && !mod) {
                    event.preventDefault();
                    onEnter();
                  }
                  onKeyPress?.(event);
                },
              }
            : { onKeyPress, ...(onEnter ? { submitBehavior: 'submit' as const, onSubmitEditing: onEnter } : {}) })}
        />
        {suffix ? (
          <View pointerEvents="none" style={styles.suffix}>
            <Text variant="hint">{suffix}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

/** How far below the top of a field with a label the input starts, so something beside it can line up with it. */
TextField.labelOffset = textStyles.label.lineHeight + labelGap;

const styles = StyleSheet.create({
  field: { gap: labelGap },
  withSuffix: { paddingEnd: 52 },
  suffix: { position: 'absolute', end: 14, top: 0, height: controlHeight, justifyContent: 'center' },
  labelRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 6 },
  input: {
    minHeight: controlHeight,
    paddingHorizontal: 14,
    paddingVertical: verticalPadding,
    borderRadius: radius.small,
    borderWidth: border,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    fontFamily: fonts.body,
    fontSize: 16,
    lineHeight,
    color: colors.text,
  },
});
