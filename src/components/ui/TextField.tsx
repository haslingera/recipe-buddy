import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactElement, type Ref, type ReactNode } from 'react';
import { FieldTouch } from '../../../modules/field-touch/src';
import {
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextInputSelectionChangeEvent,
  type ViewStyle,
} from 'react-native';
import { KeyboardEvents } from './keyboard';

import { colors, controlHeight, fonts, labelGap, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { focusedFieldRemoved } from './floating';
import { FocusHalo, focusedFilledFrame, focusedFrame } from './FocusHalo';
import { GhostText } from './GhostText';
import { haptics } from './haptics';
import { Divider } from './Divider';
import type { Icon } from './icons';

import { keyOf, noAutofill, oneLine, oneLineStyle } from './interaction';
import { caret } from './caret';
import { Field } from './Field';
import { Presence, roomCurve, roomTime, useArrival } from './Presence';
import { usePageScroll } from './scrollContext';
import { controlMetrics } from './size';
import { Text } from './Text';
import { Animated } from './animated';

/** What a ref to a TextField gives, e.g. to focus it. */
export type TextFieldRef = ComponentRef<typeof TextInput>;
type Input = TextFieldRef;

const AnimatedInput = Animated.createAnimatedComponent(TextInput);

const lineHeight = 22;
const border = 1.5;
// Vertical padding that makes one line exactly controlHeight tall, so a single line sits centered
const verticalPadding = (controlHeight - 2 * border - lineHeight) / 2;

type Props = TextInputProps & {
  /** Shown above the field. Without it, pass accessibilityLabel instead. */
  label?: string;
  /** A quiet note beside the label, e.g. "optional". */
  hint?: string;
  /** What is wrong with the input, shown beside the label (so it needs a `label`); the frame turns accent too. */
  error?: string | null;
  /**
   * The content was filled in for the person: a mustard frame on a faint wash, and with a label, `mark` beside it
   * (`FilledMark`, e.g. "Filled in"). Typing or an error takes the frame's color back.
   */
  marked?: boolean;
  mark?: string | null;
  /**
   * A quiet message under the field, e.g. what Enter does right now. Text is set in the hint style; for a note with
   * an action in it, pass its lines as `Text variant="hint"`, with a `TextLink` inside (never a `View` inside the text).
   */
  note?: string | ReactElement | null;
  containerStyle?: StyleProp<ViewStyle>;
  /** Multiline only: the field is at least this many lines tall (default 1) and grows as you type. */
  minLines?: number;
  /** Multiline only: the field stops growing here and scrolls. */
  maxLines?: number;
  /**
   * A short mark at the left end inside the field, two characters at most, e.g. a step's number. It stays beside the
   * first line of a field that grows, and the text starts after it. It is for the eye only: name the field itself
   * with `label` or `accessibilityLabel`.
   */
  leading?: string;
  /** An icon at the left end inside the field, in the muted color, e.g. a magnifier in a search field. Not with `leading`. */
  icon?: Icon;
  /** A unit at the right end inside the field, e.g. "min". Single-line fields only. */
  suffix?: string;
  /**
   * Small controls at the right end inside the field, e.g. a remove button (`size="small"`), several side by side. They stay beside the first
   * line of a field that grows, and the text always keeps its room free, so it never covers or moves the text. Not
   * together with `suffix`.
   */
  trailing?: ReactNode;
  /** The text in the semibold face, e.g. the title of a group of ingredients among the ingredients' fields. */
  strong?: boolean;
  /**
   * A line inside the field's frame, under the text and a hairline, e.g. what a step uses and a link to change it. Its
   * room opens and closes like an item of a list when it comes, goes or changes height, so the field grows smoothly.
   */
  footer?: ReactNode;
  /**
   * Makes the whole footer one tap target, from its hairline to the field's edges, e.g. to change what a step uses, so
   * a tap just under the text never lands in it by mistake. For touch and mouse only: the footer itself keeps the
   * control a keyboard or screen reader reaches, like a `TextLink` doing the same.
   */
  onFooterPress?: () => void;
  /**
   * A control on the field's line, to its right, like the button that acts on what was typed. It lines up with the
   * field, not the label, and the field takes the rest of the width. The note stays under the field.
   */
  beside?: ReactNode;
  /** Whole numbers only: anything else is dropped as it is typed, and phones show the number keypad. */
  numeric?: boolean;
  /**
   * Opts back in to the browser's and the phone's autofill, which every other field turns off (`noAutofill`): "email"
   * offers saved addresses, "one-time-code" the code from a message that just came in.
   */
  autofill?: 'email' | 'one-time-code';
  /** A one-time code: digits only, large and spaced out, for a code from an email. Use with `maxLength`. */
  code?: boolean;
  /**
   * Single-line, where there is a real keyboard: the rest of the name the text could become, faint after it, with the
   * key that takes it (`ghostKey`, "tab"), as in a `ListLine`. Tab calls `onGhost('take')`, → at the text's end
   * `onGhost('fill')`; without a ghost both keys do what they always do.
   */
  ghost?: string;
  ghostKey?: string;
  onGhost?: (how: 'take' | 'fill') => void;
  /** Enter calls this. In a multiline field Shift+Enter still starts a new line (web). */
  onEnter?: () => void;
  ref?: Ref<Input>;
};

const autofillProps = {
  email: { autoComplete: 'email', textContentType: 'emailAddress', keyboardType: 'email-address', autoCapitalize: 'none', autoCorrect: false },
  'one-time-code': { autoComplete: 'one-time-code', textContentType: 'oneTimeCode' },
} as const;

function heightFor(lines: number) {
  return lines * lineHeight + 2 * (verticalPadding + border);
}

/**
 * Sets a web textarea to the height of its text. It is measured on an invisible copy off to the side, never by
 * shrinking the field itself: shrinking makes the page shorter for a moment, and the browser then clamps (and so
 * interrupts) the scroll of the page's scroll view, which showed as jumps and as a scroll that got stuck over a field.
 * Without a limit the field never scrolls, and with one (`maxHeight`) only when the text is really longer than that.
 * The height comes from rounded measurements (a 1.5px border is not a whole number of pixels on a phone's screen), so
 * it can be a fraction of a pixel short, which would show a scrollbar for nothing: overflow is hidden unless there is
 * something to scroll to.
 * `footerRoom` is the room a footer has in the field's bottom padding right now. It is added to the text's own height
 * rather than measured with it, so while it opens the field grows by exactly as much as the footer does. Returns the
 * height without it.
 */
export function fitTextarea(element: HTMLTextAreaElement, maxHeight?: number, footerRoom?: number) {
  const style = getComputedStyle(element);
  const copy = element.cloneNode(false) as HTMLTextAreaElement;
  copy.removeAttribute('id');
  copy.setAttribute('aria-hidden', 'true');
  copy.tabIndex = -1;
  copy.value = element.value || ' ';
  Object.assign(copy.style, {
    position: 'fixed',
    top: '0',
    left: '-10000px',
    visibility: 'hidden',
    pointerEvents: 'none',
    height: 'auto',
    minHeight: '0',
    width: `${element.offsetWidth}px`,
    overflowY: 'hidden',
    boxSizing: style.boxSizing,
    ...(footerRoom === undefined ? null : { paddingBottom: `${verticalPadding}px` }),
  });
  document.body.appendChild(copy);
  // The border the screen really draws: a 1.5px border is 1px on a normal screen
  const natural = copy.scrollHeight + copy.offsetHeight - copy.clientHeight;
  document.body.removeChild(copy);
  setTextareaHeight(element, natural + (footerRoom ?? 0), maxHeight);
  return natural;
}

function setTextareaHeight(element: HTMLTextAreaElement, natural: number, maxHeight?: number) {
  const height = `${natural}px`;
  if (element.style.height !== height) element.style.height = height;
  const overflow = maxHeight !== undefined && natural > maxHeight + 2 ? 'auto' : 'hidden';
  if (element.style.overflowY !== overflow) element.style.overflowY = overflow;
}

export function TextField({ label, hint, error, marked = false, mark, note, leading, icon: IconComponent, suffix, trailing, strong, footer, onFooterPress, beside, multiline, minLines = 1, maxLines, numeric: numericOnly, autofill, code, ghost, ghostKey, onGhost, onEnter, containerStyle, style, ref, onLayout, onKeyPress: onKey, onChangeText, onFocus, onBlur, autoFocus, ...props }: Props) {
  // iOS and Android draw the focus themselves (the web in CSS): the accent frame with the soft ring around it
  const [focused, setFocused] = useState(false);
  // An error is the more important thing to say
  const filled = marked && !error;
  const numeric = numericOnly || code;
  // A field that opts in to autofill wants the browser's bar above the keyboard; every other single-line one is a
  // one-line textarea on the web, which keeps that bar away (`oneLine`)
  const single = !multiline && !autofill && !props.secureTextEntry;
  // On the web such a field is a frame with the textarea inside: a textarea clips its text at its border and scrolls no
  // further than the text, so with the padding inside it the text would run up to the border and the cursor at the end
  // would sit in the padding. The frame has the border, the color and the padding; the textarea only the text
  const framed = single && Platform.OS === 'web';
  const changeText = numeric && onChangeText ? (text: string) => onChangeText(text.replace(/\D/g, '')) : onChangeText;
  const input = useRef<Input>(null);
  // Where the caret is: → only takes the ghost from the end of the text, elsewhere it moves the caret
  const [caretAtEnd, setCaretAtEnd] = useState(true);
  const onKeyPress: Props['onKeyPress'] = (event) => {
    const { key, shift, mod } = keyOf(event);
    const how = !ghost || shift || mod ? null : key === 'Tab' ? 'take' : key === 'ArrowRight' && caretAtEnd ? 'fill' : null;
    if (how && onGhost) {
      event.preventDefault();
      onGhost(how);
    } else onKey?.(event);
  };
  const [width, setWidth] = useState(0);
  const reduce = useReduceMotion();
  // How wide the controls at the end are (one small button until measured): the text keeps that room free
  const [trailingWidth, setTrailingWidth] = useState(trailingSize);
  const trailingRoom = { paddingEnd: trailingInset + trailingWidth + spacing.s };
  // The room at both ends of the text, as the styles below give it
  const startPadding = leading ? withLeadingStart : IconComponent ? withIconStart : textInset;
  const endPadding = suffix ? withSuffixEnd : trailing ? trailingRoom.paddingEnd : textInset;
  // The footer ends where the text ends, keeping the controls' room free; padding wouldn't do, as its content is
  // positioned
  const footerEnd = { end: trailingInset + trailingWidth + spacing.s };
  // The footer sits over the field's bottom padding, which grows to make room for it. That room opens and closes like a
  // Presence item: the footer's top stays under the text and what is below the field glides along
  const [footerHeight, setFooterHeight] = useState<number | null>(null);
  // iOS and Android round both edges of a view to the screen's pixels, so its height comes back a pixel more or less
  // depending on where it is. While the room moves that is on nearly every frame, and taken as a new height each would
  // start the move over, which then crept along: only a real change (the line wraps) counts
  const measureFooter = (height: number) => setFooterHeight((now) => (now !== null && Math.abs(height - now) < 1 ? now : height));
  const [room] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(1));
  // The room the footer should have: its height, or none once it goes; unknown until it has been measured
  const hasFooter = Boolean(footer);
  const target = footerHeight === null ? null : hasFooter ? footerHeight : 0;
  // The room it has while nothing moves, as a plain number. On iOS and Android a value set on an Animated.Value without
  // an animation never reaches the layout, so a footer that is there from the start (an imported or saved recipe) lay
  // over the text. The animated value only leads while the room opens or closes. A footer that is there from the start
  // is simply there (null until it is measured); one that comes later opens its room from none
  const [still, setStill] = useState<number | null>(footer ? null : 0);
  if (target !== null && target !== still && (reduce || still === null)) setStill(target);
  const rest = target !== null && target === still ? target : null;
  // The footer last given, kept while it fades out and its room closes
  const [kept, setKept] = useState<ReactNode>(footer ?? null);
  if (footer && footer !== kept) setKept(footer);
  // With nothing to animate, it goes at once
  else if (!footer && kept && (reduce || footerHeight === null || still === 0)) setKept(null);
  const opened = useRef(0);

  useEffect(() => {
    if (target === null) return;
    if (target === still) {
      room.setValue(target);
      opened.current = target;
      shown.setValue(1);
      return;
    }
    if (hasFooter && opened.current === 0) shown.setValue(0);
    opened.current = target;
    const timing = (value: Animated.Value, toValue: number) =>
      Animated.timing(value, { toValue, duration: roomTime, easing: roomCurve, useNativeDriver: false });
    const animation = Animated.parallel([timing(room, target), timing(shown, hasFooter ? 1 : 0)]);
    animation.start(({ finished }) => {
      if (!finished) return;
      setStill(target);
      if (!hasFooter) setKept(null);
    });
    return () => animation.stop();
    // Whether there is a footer, not the footer itself: that is a new one on every render, and each letter typed would
    // start the move over from its slow beginning
  }, [hasFooter, target, still, room, shown]);

  // A browser says nothing when a focused field is removed (the sign-in code field once signed in), so the floating
  // tab bar would keep thinking the keyboard is up: tell it to look again
  useEffect(() => () => {
    if (Platform.OS === 'web') focusedFieldRemoved();
  }, []);

  // In a row that is arriving (`Presence`), iOS and Android take the focus only once its room is open, as the page
  // scrolls a focused field above the keyboard only as it takes the focus and can't while the room is still closed.
  // The browser keeps a focused field in view by itself
  const arrival = useArrival();
  const arrivalRef = useRef(arrival);
  useEffect(() => {
    arrivalRef.current = arrival;
  });
  const waitsForRoom = Platform.OS !== 'web' && arrival !== null;
  useEffect(() => {
    if (!waitsForRoom || !autoFocus) return;
    return arrivalRef.current?.whenOpen(() => input.current?.focus());
    // Only as it arrives, like autoFocus
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A focused field is kept above the keyboard on iOS and Android: once its room is open (it may just have arrived)
  // and again once the keyboard is up, the page glides it into view if the keyboard (or a docked Save button over the
  // page's end) covers it. The system's own scroll
  // to a focused field happens only once, as it takes the focus, which is too early for a field that is arriving
  const page = usePageScroll();
  // And as it grows by a line while it is written in, or that line would go behind the keyboard: then only by what it
  // grew, so a page someone scrolled to write further up in a long text stays where it is
  const grew = useRef<((by: number) => void) | null>(null);
  const lastHeight = useRef(0);
  useEffect(() => {
    if (Platform.OS === 'web' || !focused || !page) return;
    let gone = false;
    let grown = 0;
    const reveal = (atMost = Infinity) => {
      const node = input.current;
      if (gone || !node?.isFocused()) return;
      page.frame().then((frame) => {
        if (gone || !frame) return;
        node.measureInWindow((_x, top, _width, height) => {
          const below = top + height + spacing.m - (frame.top + frame.height - page.coveredBottom());
          if (below > 0 && below <= atMost) page.scrollTo(page.offset() + below, !reduce);
        });
      });
    };
    const timers: ReturnType<typeof setTimeout>[] = [];
    const soon = () => {
      timers.push(setTimeout(() => reveal(), 60));
    };
    let growing: ReturnType<typeof setTimeout> | undefined;
    grew.current = (by) => {
      grown += by;
      clearTimeout(growing);
      growing = setTimeout(() => {
        // With a little to spare for rounding
        reveal(grown + spacing.m);
        grown = 0;
      }, 30);
    };
    const stopWaiting = arrivalRef.current ? arrivalRef.current.whenOpen(soon) : (soon(), undefined);
    const shown = KeyboardEvents.addListener('keyboardDidShow', soon);
    return () => {
      gone = true;
      grew.current = null;
      clearTimeout(growing);
      timers.forEach(clearTimeout);
      stopWaiting?.();
      shown.remove();
    };
  }, [focused, page, reduce]);

  const setRefs = useCallback(
    (node: Input | null) => {
      input.current = node;
      // What the owner gets: the field, whose focus() waits for the room on iOS and Android
      const given =
        node && Platform.OS !== 'web'
          ? (new Proxy(node, {
              get(target, key) {
                if (key === 'focus') {
                  return () => {
                    const focusNow = () => target.focus();
                    if (arrivalRef.current) arrivalRef.current.whenOpen(focusNow);
                    else focusNow();
                  };
                }
                const value = Reflect.get(target, key, target);
                return typeof value === 'function' ? value.bind(target) : value;
              },
            }) as Input)
          : node;
      if (typeof ref === 'function') ref(given);
      else if (ref) ref.current = given;
    },
    [ref],
  );

  // The footer's room in this frame, and the web textarea's height without it
  const roomNow = useRef(0);
  const textHeight = useRef(0);

  // iOS and Android grow a multiline field with its text by themselves. A web textarea doesn't, so it is measured:
  // shrink it, then set it to the height of its content. The max height in the style makes it scroll beyond that.
  useLayoutEffect(() => {
    if (Platform.OS !== 'web' || !multiline) return;
    const element = input.current as unknown as HTMLTextAreaElement | null;
    if (!element?.style) return;
    textHeight.current = fitTextarea(element, maxLines ? heightFor(maxLines) : undefined, rest ?? roomNow.current);
  }, [multiline, maxLines, props.value, width, footerHeight, rest]);

  // While the footer's room opens or closes, the web textarea grows with it in the very same frame: a frame later, the
  // footer, which hangs from the field's bottom, shook up and down. Its text doesn't change, so nothing is measured
  useEffect(() => {
    if (Platform.OS !== 'web' || !multiline) return;
    const id = room.addListener(({ value }) => {
      roomNow.current = value;
      const element = input.current as unknown as HTMLTextAreaElement | null;
      if (!element?.style || !textHeight.current) return;
      setTextareaHeight(element, textHeight.current + value, maxLines ? heightFor(maxLines) : undefined);
    });
    return () => room.removeListener(id);
  }, [multiline, maxLines, room]);

  // A web textarea adds a line on Enter and ignores submitBehavior, so Enter is caught here; and a key that can't be
  // part of a number is stopped before it is inserted, not taken out afterwards
  function webKeyPress(event: Parameters<NonNullable<Props['onKeyPress']>>[0]) {
    // Cmd/Ctrl+Enter is for saving the form, not for this field
    const { key, shift, mod } = keyOf(event);
    if (numeric && key.length === 1 && !mod && !/\d/.test(key)) {
      event.preventDefault();
    } else if (onEnter && key === 'Enter' && !shift && !mod) {
      event.preventDefault();
      onEnter();
    }
    onKeyPress?.(event);
  }

  const field = (
    <AnimatedInput
      ref={setRefs as never}
      autoFocus={waitsForRoom ? false : autoFocus}
      accessibilityLabel={label}
      placeholderTextColor={colors.muted}
      {...caret}
      multiline={multiline}
      // A web textarea is two rows tall by default; this makes it start at minLines and grow from there. Only on
      // the web: on Android numberOfLines is the most lines the field shows, so it stayed one line tall
      numberOfLines={multiline && Platform.OS === 'web' ? minLines : undefined}
      onLayout={(event) => {
        const { width: wide, height: tall } = event.nativeEvent.layout;
        setWidth(wide);
        if (multiline && tall > lastHeight.current && lastHeight.current > 0) grew.current?.(tall - lastHeight.current);
        lastHeight.current = tall;
        onLayout?.(event);
      }}
      style={[
        framed ? styles.framedInput : styles.input,
        multiline && { minHeight: heightFor(minLines), textAlignVertical: 'top' },
        multiline && maxLines ? { maxHeight: heightFor(maxLines) } : null,
        !framed && leading ? styles.withLeading : null,
        !framed && IconComponent ? styles.withIcon : null,
        !framed && suffix ? styles.withSuffix : null,
        !framed && trailing ? trailingRoom : null,
        strong ? styles.strong : null,
        kept ? { paddingBottom: rest === null ? Animated.add(room, verticalPadding) : rest + verticalPadding } : null,
        code ? styles.code : null,
        !framed && filled ? styles.marked : null,
        !framed && focused ? (filled ? focusedFilledFrame : focusedFrame) : null,
        !framed && error ? styles.invalid : null,
        framed ? oneLineStyle : null,
        !multiline && Platform.OS === 'ios' ? styles.iosLine : null,
        code && Platform.OS === 'ios' ? styles.iosCode : null,
        style,
      ]}
      {...(autofill ? autofillProps[autofill] : noAutofill)}
      aria-invalid={error ? true : undefined}
      {...(filled && !framed ? filledField : null)}
      {...props}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        setFocused(false);
        onBlur?.(event);
      }}
      onChangeText={changeText}
      {...(ghost === undefined
        ? {}
        : {
            onSelectionChange: (event: TextInputSelectionChangeEvent) => {
              setCaretAtEnd(event.nativeEvent.selection.start >= (props.value ?? '').length);
              props.onSelectionChange?.(event);
            },
          })}
      {...(numeric ? { keyboardType: 'number-pad' as const, inputMode: 'numeric' as const } : {})}
      {...(Platform.OS === 'web'
        ? { onKeyPress: webKeyPress }
        : { onKeyPress, ...(onEnter ? { submitBehavior: 'submit' as const, onSubmitEditing: onEnter } : {}) })}
      {...(single
        ? oneLine({ onChangeText: changeText, onKeyPress: webKeyPress, onSubmitEditing: props.onSubmitEditing, enterKeyHint: props.enterKeyHint, returnKeyType: props.returnKeyType, inputMode: props.inputMode })
        : {})}
    />
  );

  return (
    <Field label={label} hint={hint} error={error} mark={marked ? mark : null} style={containerStyle}>
      <View style={beside ? styles.besideRow : null}>
        <View style={beside ? styles.besideField : null}>
          <FocusHalo visible={focused} filled={filled} />
          {framed ? (
            <Pressable
              // A tap on the padding, or on an icon or mark there, puts the cursor in the field, as in an input
              accessible={false}
              focusable={false}
              // On the web Pressable makes itself a tab stop whatever `focusable` says
              tabIndex={-1}
              {...(filled ? filledFrame : fieldFrame)}
              onPress={() => input.current?.focus()}
              style={[styles.frame, { paddingStart: startPadding, paddingEnd: endPadding }, filled ? styles.marked : null, error ? styles.invalid : null]}
            >
              {field}
            </Pressable>
          ) : (
            // On Android a drag that starts on the field scrolls the page (the field alone keeps it, see FieldTouchView.kt)
            <FieldTouch>{field}</FieldTouch>
          )}
          {ghost ? <GhostText value={props.value ?? ''} ghost={ghost} keyLabel={ghostKey} style={{ start: startPadding + border, end: endPadding, height: controlHeight }} /> : null}
          {leading ? (
            // Taps go through to the field
            <View pointerEvents="none" aria-hidden style={styles.leading}>
              <Text variant="bodyStrong">
                {leading}
              </Text>
            </View>
          ) : null}
          {IconComponent ? (
            <View pointerEvents="none" aria-hidden style={styles.icon}>
              <IconComponent size={iconSize} color={colors.muted} />
            </View>
          ) : null}
          {suffix ? (
            <View pointerEvents="none" style={styles.suffix}>
              <Text variant="hint">{suffix}</Text>
            </View>
          ) : null}
          {trailing ? (
            <View style={styles.trailing} onLayout={(event) => setTrailingWidth(Math.round(event.nativeEvent.layout.width))}>
              {trailing}
            </View>
          ) : null}
          {kept ? (
            <Animated.View
              pointerEvents="box-none"
              style={[styles.footer, leading ? styles.footerWithLeading : null, trailing ? footerEnd : null, rest === null ? { height: room, opacity: shown } : { height: rest, opacity: 1 }]}
            >
              <View onLayout={(event) => measureFooter(event.nativeEvent.layout.height)} style={styles.footerContent}>
                <Divider tight />
                {kept}
              </View>
            </Animated.View>
          ) : null}
          {kept && onFooterPress ? (
            // From the hairline down to the frame, the field's whole width: the room above the hairline stays the text's
            <Animated.View
              style={[
                styles.footerTarget,
                { height: Animated.add(room, verticalPadding - spacing.s).interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolateLeft: 'clamp' }) },
              ]}
            >
              <Pressable
                focusable={false}
                // On the web Pressable makes itself a tab stop whatever `focusable` says
                tabIndex={-1}
                importantForAccessibility="no-hide-descendants"
                aria-hidden
                onPress={() => {
                  haptics.tap();
                  onFooterPress();
                }}
                style={styles.footerPress}
              />
            </Animated.View>
          ) : null}
        </View>
        {beside}
      </View>
      {note === undefined ? null : (
        // A field that can have a note keeps this place for it. The gap is inside the note, so it moves with it
        <View style={styles.notePlace}>
          <Presence
            items={
              note
                ? [
                    {
                      key: 'note',
                      node: (
                        <View style={styles.note}>{typeof note === 'string' ? <Text variant="hint">{note}</Text> : note}</View>
                      ),
                    },
                  ]
                : []
            }
          />
        </View>
      )}
    </Field>
  );
}

// A small control sits as far from the field's right edge as from its top and bottom
const trailingSize = controlMetrics('small').height;
const trailingInset = (controlHeight - trailingSize) / 2;

// Puts a digit as far from the field's left edge as from its top and bottom, about 19px: digits are lower than they
// are far in, because of the room their line keeps above and below them
const leadingStart = 17.5;
const iconSize = 20;
// How far in the text starts and ends: by itself, after a leading mark, after an icon, and before a suffix
const textInset = 14;
const withLeadingStart = leadingStart + 25;
const withIconStart = textInset + iconSize + spacing.s;
const withSuffixEnd = 52;

// What a field looks like around its text, and its text
const frame = { borderRadius: radius.small, borderWidth: border, borderColor: colors.border, backgroundColor: colors.surface };
const text = { fontFamily: fonts.body, fontSize: 16, lineHeight, color: colors.text };
// The web's CSS shows hover and focus on the frame (WebStyles)
const fieldFrame = Platform.OS === 'web' ? ({ dataSet: { fieldFrame: 'true' } } as object) : {};
const filledFrame = Platform.OS === 'web' ? ({ dataSet: { fieldFrame: 'true', filled: 'true' } } as object) : {};
const filledField = Platform.OS === 'web' ? ({ dataSet: { filled: 'true' } } as object) : {};

const styles = StyleSheet.create({
  // Room for two digits and a little air before the text
  withLeading: { paddingStart: withLeadingStart },
  // The icon as far in as the text otherwise starts, and the text after it with a little air
  withIcon: { paddingStart: withIconStart },
  icon: { position: 'absolute', start: textInset, top: 0, height: controlHeight, justifyContent: 'center' },
  leading: { position: 'absolute', start: leadingStart, top: 0, height: controlHeight, justifyContent: 'center' },
  invalid: { borderColor: colors.danger },
  marked: { borderColor: colors.filled, borderStyle: 'dashed', backgroundColor: colors.filledWash },
  code: { fontFamily: fonts.bodySemiBold, fontSize: 22, letterSpacing: 8, fontVariant: ['tabular-nums'] },
  // Takes back the field's own gap, which would otherwise be there with no note
  notePlace: { marginTop: -labelGap },
  besideRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.m },
  besideField: { flex: 1, minWidth: 0 },
  note: { paddingTop: labelGap },
  withSuffix: { paddingEnd: withSuffixEnd },
  // Side by side when there are several, e.g. add and remove
  trailing: { position: 'absolute', end: trailingInset, top: trailingInset, flexDirection: 'row', gap: spacing.xs },
  strong: { fontFamily: fonts.bodySemiBold },
  // Starts where the text starts and ends where it ends, on the field's bottom padding
  footer: { position: 'absolute', start: 14, end: 14, bottom: verticalPadding + border, overflow: 'hidden' },
  // From the top of its room down, so it stays under the text as the room opens; a hairline between it and the text
  footerContent: { position: 'absolute', top: 0, start: 0, end: 0, paddingTop: spacing.s, gap: spacing.s },
  footerWithLeading: { start: leadingStart + 25 },
  footerTarget: { position: 'absolute', start: border, end: border, bottom: border, borderBottomLeftRadius: radius.small, borderBottomRightRadius: radius.small, overflow: 'hidden' },
  footerPress: { flex: 1, cursor: 'pointer' },
  suffix: { position: 'absolute', end: 14, top: 0, height: controlHeight, justifyContent: 'center' },
  input: { minHeight: controlHeight, paddingHorizontal: textInset, paddingVertical: verticalPadding, ...frame, ...text },
  // iOS centers a one-line field's text itself, and sets it too low with a line height
  iosLine: { lineHeight: undefined },
  // The code's bigger letters and the padding would make the field taller than the others
  iosCode: { paddingVertical: 0 },
  // A one-line field on the web: the frame around the field, and the field in it with only its text (`framed`)
  // As tall as an input, whatever the screen makes of the 1.5px border; the field fills it
  frame: { ...frame, minHeight: controlHeight },
  framedInput: { ...text, flexGrow: 1, paddingVertical: verticalPadding, paddingHorizontal: 0 },
});
