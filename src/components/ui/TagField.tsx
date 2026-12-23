import { useRef, useState, type ComponentRef } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { colors, controlHeight, fonts, radius, spacing } from '@/theme';

import { caret } from './caret';
import { ChoiceChips } from './ChoiceChips';
import { Field } from './Field';
import { FocusHalo, focusedFrame } from './FocusHalo';
import { haptics } from './haptics';
import { XIcon } from './icons';
import { instantPress, interaction, keyOf, noAutofill, oneLine, oneLineStyle } from './interaction';
import { fillStyle } from './surface';
import { Text } from './Text';

type Props = {
  label: string;
  /** False where a title over the field says it already: then the label is only its accessible name. */
  showLabel?: boolean;
  /** A quiet note beside the label, e.g. "optional". */
  hint?: string;
  tags: string[];
  onChange: (tags: string[]) => void;
  /** Turns typed text into tags: splits at commas, cleans each one up and leaves out ones already there. */
  addTags: (tags: string[], text: string) => string[];
  /** Tags to offer under the field for what is typed so far, e.g. ones used on other recipes. */
  suggestionsFor?: (typed: string) => string[];
  placeholder?: string;
  /** Accessible name of a tag's remove button, e.g. "Remove quick". */
  removeLabel: (tag: string) => string;
  /** A quiet line under the field, e.g. how to add a tag. */
  note?: string;
};

// Marks the frame for the web's focus and hover styles (WebStyles.web.tsx), like a stepper's
const frameProps = Platform.OS === 'web' ? ({ dataSet: { tagField: 'true' } } as object) : {};

const chipHeight = 32;
// The tags sit as far from the frame as from each other, and a row of them is as tall as a text field
const inset = (controlHeight - 3 - chipHeight) / 2;
const webLineHeight = 22;

/**
 * Tags in a text field: each one a chip with a cross, the cursor after them. Enter or a comma turns what is typed into a
 * tag, Backspace in the empty field takes the last one back into the text. Suggestions show under it as chips to tap.
 */
export function TagField({ label, showLabel = true, hint, tags, onChange, addTags, suggestionsFor, placeholder, removeLabel, note }: Props) {
  const [text, setText] = useState('');
  const [focused, setFocused] = useState(false);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const suggestions = suggestionsFor?.(text) ?? [];

  function commit(value = text) {
    const next = addTags(tags, value);
    if (next.length !== tags.length) {
      haptics.tap();
      onChange(next);
    }
    setText('');
  }

  const changeText = (value: string) => (value.includes(',') ? commit(value) : setText(value));
  function keyPress(event: Parameters<NonNullable<TextInputProps['onKeyPress']>>[0]) {
    const { key, mod } = keyOf(event);
    if (Platform.OS === 'web' && key === 'Enter' && !mod) {
      // Enter adds the tag instead of submitting anything around it
      event.preventDefault();
      commit();
    } else if (key === 'Backspace' && text === '' && tags.length) {
      // The last tag goes back into the text, to change it
      event.preventDefault?.();
      setText(tags[tags.length - 1]);
      onChange(tags.slice(0, -1));
    }
  }

  return (
    <Field label={showLabel ? label : undefined} hint={hint}>
      <Pressable
        // Tapping the frame beside the tags puts the cursor in the field
        onPress={() => input.current?.focus()}
        accessible={false}
        {...frameProps}
        style={[styles.frame, focused && focusedFrame]}
      >
        <FocusHalo visible={focused} />
        {tags.map((tag) => (
          <View key={tag} style={styles.tag}>
            <Text variant="label" style={styles.tagText}>
              {tag}
            </Text>
            <Pressable
              {...instantPress}
              accessibilityRole="button"
              accessibilityLabel={removeLabel(tag)}
              hitSlop={8}
              onPress={() => {
                haptics.tap();
                onChange(tags.filter((other) => other !== tag));
              }}
              style={(state) => [styles.remove, fillStyle(interaction(state))]}
            >
              <XIcon size={14} color={colors.muted} />
            </Pressable>
          </View>
        ))}
        <TextInput
          ref={input}
          accessibilityLabel={label}
          value={text}
          placeholder={tags.length ? undefined : placeholder}
          placeholderTextColor={colors.muted}
          {...caret}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          submitBehavior="submit"
          {...noAutofill}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false);
            // What is typed and then left counts as a tag too
            if (text.trim()) commit();
          }}
          onChangeText={changeText}
          onSubmitEditing={() => commit()}
          onKeyPress={keyPress}
          {...oneLine({ onChangeText: changeText, onKeyPress: keyPress, onSubmitEditing: () => commit(), returnKeyType: 'done' })}
          style={[styles.input, oneLineStyle, Platform.OS === 'web' && styles.inputWeb]}
        />
      </Pressable>
      {suggestions.length ? (
        <ChoiceChips
          options={suggestions.map((tag) => ({ key: tag, label: tag }))}
          // Keeps the cursor in the field while a suggestion is tapped
          onTouchStart={() => input.current?.focus()}
          onSelect={(tag) => {
            onChange(addTags(tags, tag));
            setText('');
            input.current?.focus();
          }}
        />
      ) : null}
      {note ? <Text variant="hint">{note}</Text> : null}
    </Field>
  );
}

const styles = StyleSheet.create({
  frame: {
    minHeight: controlHeight,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.s,
    padding: inset,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  // On the web the frame shows focus like a text field (WebStyles); on iOS and Android it turns accent
  tag: {
    height: chipHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingStart: spacing.m,
    paddingEnd: spacing.xs,
    borderRadius: radius.pill,
    backgroundColor: colors.track,
  },
  tagText: { fontSize: 14 },
  remove: { width: 24, height: 24, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  input: {
    flexGrow: 1,
    minWidth: 96,
    height: chipHeight,
    paddingHorizontal: spacing.xs,
    // Android adds its own padding above and below, which cuts the text off in a field this low
    paddingVertical: 0,
    includeFontPadding: false,
    textAlignVertical: 'center',
    fontFamily: fonts.body,
    fontSize: 16,
    color: colors.text,
  },
  // A web textarea (`oneLine`) starts its text at the top: one line of this height, centered by the padding. And it
  // clips its text at its border, so the room beside the text is outside it
  inputWeb: { lineHeight: webLineHeight, paddingVertical: (chipHeight - webLineHeight) / 2, paddingHorizontal: 0, marginHorizontal: spacing.xs },
});
