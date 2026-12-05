import { useEffect, useRef } from 'react';
import { KeyboardAvoidingView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, labelGap, pagePadding, pageWidth, spacing } from '@/theme';

import { ChoiceChips, type ChoiceOption } from './ChoiceChips';
import { focusedFieldRemoved, useDockedAtBottom, useKeyboardShown } from './floating';
import { ArrowUpIcon } from './icons';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { TextField, type TextFieldRef } from './TextField';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  /** Return or the arrow: the line is done. The field stays open, empty, for the next one. */
  onSubmit: () => void;
  /** The field lost the focus (the keyboard went down, or a tap elsewhere): the composer is done. */
  onClose: () => void;
  placeholder: string;
  /** Accessible name of the arrow button. */
  submitLabel: string;
  /** Things to pick instead of typing them, above the field; none hides the row. */
  suggestions?: ChoiceOption[];
  /** What the suggestions are ("Bought before"). */
  suggestionsLabel?: string;
  onSuggestion?: (key: string) => void;
  /**
   * docked: on the keyboard at the bottom of the window, over the page, like a message field (it takes the focus at
   * once). inline: where it is put, for the catalog.
   */
  placement?: 'docked' | 'inline';
};

/**
 * A field docked on the keyboard to add one thing after another, like writing messages: Return (or the arrow) adds the
 * line and keeps the field open for the next. Suggestions to tap sit above it in one row that scrolls sideways.
 */
export function Composer({
  value,
  onChangeText,
  onSubmit,
  onClose,
  placeholder,
  submitLabel,
  suggestions = [],
  suggestionsLabel,
  onSuggestion,
  placement = 'docked',
}: Props) {
  const input = useRef<TextFieldRef>(null);
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardShown();
  const docked = placement === 'docked';
  // It takes the place of the tab bar and the add button
  useDockedAtBottom(docked);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (closing.current) clearTimeout(closing.current);
  }, []);
  // A browser says nothing when a focused field is removed, so once it is gone the keyboard's state is looked at again
  // and the floating controls come back (`useKeyboardShown`)
  useEffect(() => () => focusedFieldRemoved(), []);

  // A tap on a suggestion or the arrow takes the focus away for a moment (on the web); only a focus that stays away
  // closes it
  const blurred = () => {
    if (!docked) return;
    if (closing.current) clearTimeout(closing.current);
    closing.current = setTimeout(() => {
      if (!input.current?.isFocused()) onClose();
    }, 150);
  };
  const refocus = () => input.current?.focus();

  const panel = (
    <View style={[styles.panel, docked && styles.docked, docked && { paddingBottom: spacing.s + (keyboard ? 0 : insets.bottom) }]}>
      <View style={styles.column}>
        {suggestions.length ? (
          <View style={styles.suggestions}>
            {suggestionsLabel ? (
              <Text variant="label" color={colors.muted}>
                {suggestionsLabel}
              </Text>
            ) : null}
            <ChoiceChips
              options={suggestions}
              scroll
              keepKeyboard
              onTouchStart={refocus}
              onSelect={(key) => {
                onSuggestion?.(key);
                refocus();
              }}
            />
          </View>
        ) : null}
        <TextField
          ref={input}
          accessibilityLabel={placeholder}
          placeholder={placeholder}
          value={value}
          onChangeText={onChangeText}
          autoFocus={docked}
          returnKeyType="done"
          enterKeyHint="enter"
          onEnter={() => {
            onSubmit();
            refocus();
          }}
          onBlur={blurred}
          trailing={
            <IconButton
              size="small"
              filled
              icon={ArrowUpIcon}
              label={submitLabel}
              onPress={() => {
                onSubmit();
                refocus();
              }}
            />
          }
        />
      </View>
    </View>
  );

  if (!docked) return panel;
  return (
    // Lifted by the keyboard like a sheet
    <KeyboardAvoidingView behavior="padding" style={styles.overlay} pointerEvents="box-none">
      {panel}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  panel: { paddingTop: spacing.m, paddingBottom: spacing.s },
  // Over the page, across the window, with a hairline where the page goes under it
  docked: { backgroundColor: colors.surface, borderTopWidth: 1, borderTopColor: colors.border, paddingHorizontal: pagePadding },
  // Its content stays in the page's column on a wide screen
  column: { width: '100%', maxWidth: pageWidth - 2 * pagePadding, alignSelf: 'center', gap: spacing.s },
  suggestions: { gap: labelGap },
});
