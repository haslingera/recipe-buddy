import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Animated, Easing, Keyboard, Platform, StyleSheet, View, type GestureResponderEvent, type KeyboardEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, motion, pagePadding, pageWidth, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { ChoiceChips, type ChoiceOption } from './ChoiceChips';
import { focusedFieldRemoved, useDockedAtBottom, useKeyboardShown } from './floating';
import { CheckIcon, PlusIcon, TrashIcon } from './icons';
import { IconButton } from './IconButton';
import { Text } from './Text';
import { TextField, type TextFieldRef } from './TextField';

type Props = {
  value: string;
  onChangeText: (text: string) => void;
  /** Return or the round button: the line is done. Adding keeps the field open, empty, for the next one. */
  onSubmit: () => void;
  /** Done, a swipe down, or the focus leaving for good (the keyboard went down, a tap elsewhere): the composer is done. */
  onClose: () => void;
  /** What it is doing, at the top of the panel ("Add items", "Edit item"). */
  title: string;
  /** The button that closes it ("Done"). */
  doneLabel: string;
  placeholder: string;
  /** Accessible name of the round button beside the field ("Add", "Save"). */
  submitLabel: string;
  /** Things to pick instead of typing them, above the field; none hides the row. */
  suggestions?: ChoiceOption[];
  onSuggestion?: (key: string) => void;
  /** Changing one thing instead of adding: the round button saves (a check), and a bin before the field removes it. */
  editing?: { removeLabel: string; onRemove: () => void } | null;
  /**
   * docked: on the keyboard at the bottom of the window, over the page, like a message field (it takes the focus at
   * once). inline: where it is put, for the catalog.
   */
  placement?: 'docked' | 'inline';
};

/** How far down a swipe has to go to close it. */
const swipeToClose = 48;

/**
 * A panel docked on the keyboard to add one thing after another: a field with a round + beside it (Return does the
 * same), which adds the line and keeps the field open for the next. Suggestions to tap sit above it in one row that
 * scrolls sideways. There is no dark layer: the page stays in view and scrolls above it. It slides up as it comes and
 * back down as it goes; Done or a swipe down on its top closes it. With `editing` it changes one thing instead.
 */
export function Composer({
  value,
  onChangeText,
  onSubmit,
  onClose,
  title,
  doneLabel,
  placeholder,
  submitLabel,
  suggestions = [],
  onSuggestion,
  editing,
  placement = 'docked',
}: Props) {
  const input = useRef<TextFieldRef>(null);
  const insets = useSafeAreaInsets();
  const keyboard = useKeyboardShown();
  const reduce = useReduceMotion();
  const docked = placement === 'docked';
  // It takes the place of the tab bar and the add button
  useDockedAtBottom(docked);
  const closing = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (closing.current) clearTimeout(closing.current);
    },
    [],
  );
  // Lifted by as much as the keyboard covers of it (iOS and Android; a browser shrinks the page itself). Measured in
  // the window, since the page under the navigation bar does not start at the window's top: React Native's
  // KeyboardAvoidingView measures within the page, which left the field under the keyboard on Android, whose
  // edge-to-edge window no longer shrinks for the keyboard either
  const overlay = useRef<ComponentRef<typeof View>>(null);
  const [lift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!docked || Platform.OS === 'web') return;
    const move = (to: number, duration?: number) => {
      if (reduce || !duration) lift.setValue(to);
      else Animated.timing(lift, { toValue: to, duration, easing: Easing.bezier(0.2, 0.8, 0.2, 1), useNativeDriver: true }).start();
    };
    const show = (event: KeyboardEvent) => {
      const top = event.endCoordinates.screenY;
      overlay.current?.measureInWindow((_x: number, y: number, _width: number, height: number) => move(Math.max(0, y + height - top), event.duration));
    };
    const hide = (event: KeyboardEvent) => move(0, event?.duration);
    // iOS tells before the keyboard moves, so the panel moves with it; Android only once it has
    const shown = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', show);
    // A keyboard that changes its height (the suggestions bar of another language) moves it along
    const changed = Platform.OS === 'ios' ? Keyboard.addListener('keyboardWillChangeFrame', show) : null;
    const hidden = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', hide);
    // Opened with the keyboard already up (from editing one thing to adding)
    const metrics = Keyboard.metrics();
    if (metrics) show({ endCoordinates: metrics, duration: 0 } as KeyboardEvent);
    return () => {
      shown.remove();
      changed?.remove();
      hidden.remove();
    };
  }, [docked, reduce, lift]);

  // A browser says nothing when a focused field is removed, so once it is gone the keyboard's state is looked at again
  // and the floating controls come back (`useKeyboardShown`)
  useEffect(() => () => focusedFieldRemoved(), []);

  // It rises from below the window as it comes. Its height is only known once drawn, so it starts well out of sight
  const [height, setHeight] = useState(400);
  const [rise] = useState(() => new Animated.Value(docked && !reduce ? 1 : 0));
  // Follows a finger dragging its top down
  const [drag] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!docked || reduce) return;
    Animated.timing(rise, { toValue: 0, duration: motion.base, easing: Easing.bezier(0.3, 0.7, 0.3, 1), useNativeDriver: true }).start();
  }, [docked, reduce, rise]);

  // It slides back down, then the page takes it away
  const close = () => {
    if (closing.current) clearTimeout(closing.current);
    input.current?.blur();
    if (!docked || reduce) {
      onClose();
      return;
    }
    Animated.timing(rise, { toValue: 1, duration: motion.back, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onClose());
  };
  // A finger dragging its top down: the panel follows it, and far or fast enough closes it
  const swipeStart = useRef<{ y: number; time: number } | null>(null);
  const swipeHandlers = {
    onStartShouldSetResponder: () => false,
    onMoveShouldSetResponder: (event: GestureResponderEvent) => {
      swipeStart.current ??= { y: event.nativeEvent.pageY, time: Date.now() };
      return event.nativeEvent.pageY - swipeStart.current.y > 6;
    },
    onResponderMove: (event: GestureResponderEvent) => {
      if (swipeStart.current) drag.setValue(Math.max(0, event.nativeEvent.pageY - swipeStart.current.y));
    },
    onResponderRelease: (event: GestureResponderEvent) => {
      const from = swipeStart.current;
      swipeStart.current = null;
      if (!from) return;
      const distance = event.nativeEvent.pageY - from.y;
      if (distance > swipeToClose || distance / Math.max(1, Date.now() - from.time) > 0.5) close();
      else Animated.timing(drag, { toValue: 0, duration: motion.fast, useNativeDriver: true }).start();
    },
    onResponderTerminate: () => {
      swipeStart.current = null;
      drag.setValue(0);
    },
    onTouchEnd: () => {
      swipeStart.current = null;
    },
  };

  // A tap on a suggestion or the round button takes the focus away for a moment (on the web); only a focus that stays
  // away closes it
  const blurred = () => {
    if (!docked) return;
    if (closing.current) clearTimeout(closing.current);
    closing.current = setTimeout(() => {
      if (!input.current?.isFocused()) close();
    }, 150);
  };
  const refocus = () => input.current?.focus();
  const submit = () => {
    onSubmit();
    if (!editing) refocus();
  };

  const panel = (
    <Animated.View
      onLayout={(event) => setHeight(event.nativeEvent.layout.height)}
      style={[
        styles.panel,
        docked && styles.docked,
        docked && { paddingBottom: spacing.s + (keyboard ? 0 : insets.bottom) },
        docked && {
          transform: [
            {
              translateY: Animated.subtract(Animated.add(rise.interpolate({ inputRange: [0, 1], outputRange: [0, height + 24] }), drag), lift),
            },
          ],
        },
      ]}
    >
      <View style={styles.column}>
        {/* Its top: a handle to swipe it down, what it is doing and Done */}
        <View {...(docked ? swipeHandlers : null)}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text variant="label" color={colors.muted}>
              {title}
            </Text>
            <Button variant="text" size="small" fit label={doneLabel} onPress={close} />
          </View>
        </View>
        {suggestions.length && !editing ? (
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
        ) : null}
        <View style={styles.entry}>
          {editing ? <IconButton icon={TrashIcon} tone="muted" label={editing.removeLabel} onPress={editing.onRemove} /> : null}
          <TextField
            ref={input}
            accessibilityLabel={placeholder}
            placeholder={placeholder}
            value={value}
            onChangeText={onChangeText}
            autoFocus={docked}
            returnKeyType="done"
            enterKeyHint={editing ? 'done' : 'enter'}
            onEnter={() => {
              // Return on an empty field: done
              if (!value.trim()) close();
              else submit();
            }}
            onBlur={blurred}
            containerStyle={styles.field}
          />
          <IconButton filled flush icon={editing ? CheckIcon : PlusIcon} label={submitLabel} onPress={submit} />
        </View>
      </View>
    </Animated.View>
  );

  if (!docked) return panel;
  return (
    <View ref={overlay} collapsable={false} style={styles.overlay} pointerEvents="box-none">
      {panel}
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  panel: { paddingBottom: spacing.s },
  // Over the page, across the window, with rounded top corners and a soft shadow where the page goes under it
  docked: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.large,
    borderTopRightRadius: radius.large,
    paddingHorizontal: pagePadding,
    ...shadow.sheet,
  },
  // Its content stays in the page's column on a wide screen
  column: { width: '100%', maxWidth: pageWidth - 2 * pagePadding, alignSelf: 'center', gap: spacing.s },
  handle: { alignSelf: 'center', width: 36, height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, marginTop: spacing.s },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  field: { flex: 1 },
});
