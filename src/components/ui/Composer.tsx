import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BackHandler, Easing, Platform, StyleSheet, View } from 'react-native';
import { KeyboardEvents, KeyboardStickyView } from './keyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, motion, pagePadding, pageWidth, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { ChoiceChips, type ChoiceOption } from './ChoiceChips';
import { focusedFieldRemoved, useDockedAtBottom, useKeyboardShown } from './floating';
import { CheckIcon, PlusIcon, TrashIcon } from './icons';
import { IconButton } from './IconButton';
import { SheetHandle, useSwipeDown } from './Sheet';
import { Text } from './Text';
import { TextField, type TextFieldRef } from './TextField';
import { Animated } from './animated';
import { shadow } from './shadow';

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
  /** Keys of suggestions shown as chosen (green, with a check): already on the list, tapping takes them off. */
  chosenSuggestions?: string[];
  onSuggestion?: (key: string) => void;
  /** Changing one thing instead of adding: the round button saves (a check), and a bin before the field removes it. */
  editing?: { removeLabel: string; onRemove: () => void } | null;
  /**
   * docked: on the keyboard at the bottom of the window, over the page, like a message field (it takes the focus at
   * once). inline: where it is put, for the catalog.
   */
  placement?: 'docked' | 'inline';
  /** Its height once drawn, so a page can keep the end of its content above it (in a browser 0 as soon as it starts to go). */
  onHeight?: (height: number) => void;
};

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
  chosenSuggestions,
  onSuggestion,
  editing,
  placement = 'docked',
  onHeight,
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
  // A browser says nothing when a focused field is removed, so once it is gone the keyboard's state is looked at again
  // and the floating controls come back (`useKeyboardShown`)
  useEffect(() => () => focusedFieldRemoved(), []);

  // A browser scrolls a field it focuses into view, and this one is still below the window: the whole page would jump
  // up and slide back as the panel rises. So it takes the focus without that (still within the tap, for a phone's keyboard)
  useLayoutEffect(() => {
    if (!docked || Platform.OS !== 'web') return;
    (input.current as unknown as HTMLElement | null)?.focus({ preventScroll: true });
    // Only as it comes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // On Android it doesn't ride on the keyboard frame by frame, which made every frame of its coming and going heavy: it
  // slides on its own, as in a browser, to where the keyboard will end. Its surface reaches down behind the keyboard,
  // so nothing of the page shows between them while the two move
  const ownSlide = docked && Platform.OS === 'android';
  const keyboardEnd = useKeyboardEnd(ownSlide);

  // It rises from below the window as it comes. Its height is only known once drawn, so it starts well out of sight
  // (so it only starts rising once its height is known: a change of height midway would make it jump)
  const [height, setHeight] = useState(0);
  const [rise] = useState(() => new Animated.Value(docked && !reduce ? 1 : 0));
  const measured = height > 0 && (!ownSlide || keyboardEnd !== null);
  useEffect(() => {
    if (!docked || reduce || !measured) return;
    // A frame later, once the page has taken in the panel's height, so the work of that frame doesn't eat its start
    const frame = requestAnimationFrame(() =>
      Animated.timing(rise, { toValue: 0, duration: motion.base, easing: Easing.bezier(0.3, 0.7, 0.3, 1), useNativeDriver: true }).start(),
    );
    return () => cancelAnimationFrame(frame);
  }, [docked, reduce, rise, measured]);

  // It slides back down, then the page takes it away
  const leaving = useRef(false);
  const close = () => {
    if (closing.current) clearTimeout(closing.current);
    if (leaving.current) return;
    leaving.current = true;
    input.current?.blur();
    if (!docked || reduce) {
      onClose();
      return;
    }
    // In a browser and on Android the page's room for it closes as it slides down, not after (on iOS the page follows
    // the keyboard, which goes down with it)
    if (Platform.OS === 'web' || ownSlide) onHeight?.(0);
    Animated.timing(rise, { toValue: 1, duration: motion.back, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onClose());
  };
  // Android's back button first only puts the keyboard down, which leaves the field focused: the panel goes with it,
  // as it does for a tap elsewhere. With no keyboard up (a hardware one), back closes it too.
  const closeRef = useRef(close);
  useEffect(() => {
    closeRef.current = close;
  });
  useEffect(() => {
    if (!docked || Platform.OS !== 'android') return;
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => closeRef.current());
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      closeRef.current();
      return true;
    });
    return () => {
      hide.remove();
      back.remove();
    };
  }, [docked]);

  // A finger dragging its top down: the panel follows it, and far or fast enough closes it
  const { drag, handlers: swipeHandlers } = useSwipeDown(close);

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
      onLayout={(event) => {
        setHeight(event.nativeEvent.layout.height);
        onHeight?.(event.nativeEvent.layout.height);
      }}
      style={[
        styles.panel,
        docked && styles.docked,
        // As far from the keyboard as from the window's sides; without one, clear of the home indicator
        docked && {
          paddingBottom: ownSlide && keyboardEnd
            ? keyboardEnd + pagePadding
            : keyboard && !ownSlide
              ? pagePadding
              : Math.max(pagePadding, spacing.s + insets.bottom),
        },
        docked && {
          transform: [
            {
              translateY: Animated.add(rise.interpolate({ inputRange: [0, 1], outputRange: [0, (height || 600) + 24] }), drag),
            },
          ],
        },
      ]}
    >
      <View style={styles.column}>
        {/* Its top: a handle to swipe it down, what it is doing and Done */}
        <View {...(docked ? swipeHandlers : null)}>
          <SheetHandle />
          <View style={styles.header}>
            <Text variant="label" color={colors.muted}>
              {title}
            </Text>
            <Button variant="text" size="small" fit label={doneLabel} onPress={close} />
          </View>
        </View>
        {editing ? null : (
          // The row keeps its height without suggestions too, so the panel never jumps while typing
          <View style={styles.chips}>
            {suggestions.length ? (
              <ChoiceChips
                options={suggestions}
                selectedKeys={chosenSuggestions}
                scroll
                keepKeyboard
                onTouchStart={refocus}
                onSelect={(key) => {
                  onSuggestion?.(key);
                  refocus();
                }}
              />
            ) : null}
          </View>
        )}
        <View style={styles.entry}>
          {editing ? <IconButton icon={TrashIcon} tone="muted" label={editing.removeLabel} onPress={editing.onRemove} /> : null}
          <TextField
            ref={input}
            accessibilityLabel={placeholder}
            placeholder={placeholder}
            value={value}
            onChangeText={onChangeText}
            autoFocus={docked && Platform.OS !== 'web'}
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
  if (ownSlide) {
    return (
      <View style={styles.overlay} pointerEvents="box-none">
        {panel}
      </View>
    );
  }
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Rides on the keyboard as it moves, frame by frame (a browser shrinks the page itself) */}
      <KeyboardStickyView>{panel}</KeyboardStickyView>
    </View>
  );
}

// The keyboard's height, kept from one time to the next: it is the same each time, and known before it moves
let lastKeyboardHeight: number | null = null;

/**
 * Where the keyboard will end, once, as it starts to move (null until known; 0 without an on-screen keyboard). Not
 * frame by frame: what sits on it moves on its own.
 */
function useKeyboardEnd(active: boolean): number | null {
  const [end, setEnd] = useState<number | null>(() => (active ? lastKeyboardHeight : null));
  useEffect(() => {
    if (!active) return;
    const show = KeyboardEvents.addListener('keyboardWillShow', (event) => {
      lastKeyboardHeight = event.height;
      setEnd(event.height);
    });
    // Its height can change while it is up (another keyboard, its row of words)
    const shown = KeyboardEvents.addListener('keyboardDidShow', (event) => {
      lastKeyboardHeight = event.height;
      setEnd(event.height);
    });
    // A hardware keyboard: nothing comes, so it slides up to the window's bottom
    const none = setTimeout(() => setEnd((current) => current ?? 0), 400);
    return () => {
      show.remove();
      shown.remove();
      clearTimeout(none);
    };
  }, [active]);
  return end;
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
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 },
  // As tall as a chip
  chips: { minHeight: 36 },
  entry: { flexDirection: 'row', alignItems: 'center', gap: spacing.s },
  field: { flex: 1 },
});
