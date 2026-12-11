import { useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { KeyboardEvents, KeyboardStickyView } from 'react-native-keyboard-controller';

import { colors, controlHeight, floating, motion, pagePadding, radius, shadow } from '@/theme';

import { useReduceMotion } from './Appear';
import { ChoiceChips, type ChoiceOption } from './ChoiceChips';
import { thinKeyboard, useFloatingBarWidth, useFloatingLayout } from './floating';
import { Presence, roomCurve } from './Presence';
import { Scrim } from './Scrim';
import { controlMetrics } from './size';
import { Animated } from './animated';
import { useWindowWidth } from './useCompact';

type Props = {
  /** The line itself: a `ListLine` (mark `add`). It stays mounted wherever the dock is, so it keeps the focus. */
  children: ReactNode;
  /**
   * An on-screen keyboard is up while a line of the page is written: the dock rides on it, with the chips above the line,
   * and the tab bar steps aside. Off, it floats just above the tab bar.
   */
  onKeyboard: boolean;
  /**
   * The chips above the line while one writes (suggestions; the grocery list gives them only on an on-screen keyboard): their room opens when they are given and
   * closes when they go. A press on one leaves the focus (and the keyboard) where it is.
   */
  chips?: { options: ChoiceOption[]; selectedKeys?: string[]; onSelect: (key: string) => void };
  /** Something that rises above the dock, e.g. an Undo toast (`Toast inBar="row"`), `floating.lineGap` over the chips or the line. */
  above?: ReactNode;
  /** A press anywhere on the paper: the page focuses the line (the paper shows a text cursor). */
  onPressPaper?: () => void;
  /** How tall the line's paper is, and the chips' row over it with its gap to the line while it shows, for the page to keep that room at its end. */
  onHeight?: (height: { line: number; chips: number }) => void;
};

/**
 * A page's add line docked at the bottom of the window, on every device: a `ListLine` on the tab bar's paper (surface,
 * pill, the bar's shadow), floating `floating.lineGap` above the tab bar and as wide as it (the window less its sides on
 * a phone, `floating.lineWidth` from 640px). While an on-screen keyboard is up it rides on it, the chips' row opening its
 * room above the line on the fade the tab bar has; the tab bar steps aside. With a real keyboard nothing moves, and any
 * chips open above the line where it is. On iOS it
 * rides on the keyboard frame by frame; on Android and in a browser it glides to where the keyboard ends (`motion.base`).
 * Put it after the page's content, which keeps the line's room at its end (`onHeight`).
 */
export function DockedLine({ children, onKeyboard, chips, above, onPressPaper, onHeight }: Props) {
  const layout = useFloatingLayout();
  const width = useWindowWidth();
  // Its bottom edge at rest: the tab bar's top, and the gap
  const rest = layout.bottom + layout.barHeight + floating.lineGap;
  const [chipsHeight, setChipsHeight] = useState(0);
  const [lineHeight, setLineHeight] = useState(0);
  const hasChips = Boolean(chips);
  useEffect(() => {
    onHeight?.({ line: lineHeight, chips: hasChips ? chipsHeight : 0 });
  }, [lineHeight, chipsHeight, hasChips, onHeight]);

  // As wide as the tab bar: on a phone the window less its sides, from 640px the bar's own width (its labels decide it;
  // `floating.lineWidth` until it is known)
  const barWidth = useFloatingBarWidth();
  const lineWidth = layout.compact ? width - layout.left - layout.right : Math.min(barWidth || floating.lineWidth, width - 2 * pagePadding);
  // The fade spans the window, as the tab bar's does (on a phone each side by its own inset)
  const beside = layout.compact ? { left: -layout.left, right: -layout.right } : { left: -(width - lineWidth) / 2, right: -(width - lineWidth) / 2 };
  const column = (
    <View pointerEvents="box-none" style={{ width: lineWidth, alignSelf: 'center' }}>
      {/* Riding on the keyboard: the tab bar's fade behind the chips and the line, down behind the keyboard (at rest there
          is none: the line's paper is enough, and a second fade over the tab bar's would show as bands) */}
      {onKeyboard ? (
        <View style={[styles.scrim, beside]} pointerEvents="none">
          <Scrim id="dockedLineScrim" />
        </View>
      ) : null}
      {above ? <View pointerEvents="box-none" style={styles.above}>{above}</View> : null}
      <Presence
        items={
          chips
            ? [
                {
                  key: 'chips',
                  node: (
                    <View
                      // On a phone they scroll on to the window's edge; from 640px they keep to the line's width
                      style={[styles.chips, !layout.compact && styles.chipsWide]}
                      onLayout={(event) => setChipsHeight(event.nativeEvent.layout.height)}
                      // The line keeps the focus while a chip is pressed (web: a press would otherwise move it away first,
                      // and the chips would go with the keyboard before the press arrived)
                      {...(Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {})}
                    >
                      <ChoiceChips options={layout.compact ? chips.options : chips.options.slice(0, wideChips)} selectedKeys={chips.selectedKeys} onSelect={chips.onSelect} scroll keepKeyboard />
                    </View>
                  ),
                },
              ]
            : []
        }
      />
      {/* All of it is the line: a press anywhere on the paper writes in it, no hover */}
      <Pressable
        accessible={false}
        onPress={onPressPaper}
        style={styles.paper}
        onLayout={(event) => setLineHeight(event.nativeEvent.layout.height)}
        // Web: a press beside the field never takes the focus from it first (the chips would close and open again)
        {...(Platform.OS === 'web'
          ? ({ onMouseDown: (event: { target: unknown; preventDefault: () => void }) => !/^(INPUT|TEXTAREA)$/.test((event.target as HTMLElement).tagName) && event.preventDefault() } as object)
          : {})}
      >
        {children}
      </Pressable>
    </View>
  );

  if (Platform.OS === 'ios') return <IOSLift rest={rest} on={onKeyboard}>{column}</IOSLift>;
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {Platform.OS === 'android' ? <AndroidLift rest={rest} on={onKeyboard}>{column}</AndroidLift> : <WebLift rest={rest} on={onKeyboard}>{column}</WebLift>}
    </View>
  );
}

/**
 * iOS: rides on the keyboard frame by frame, the keyboard gap above it instead of above the tab bar. It keeps riding
 * until the keyboard is all the way down (`on` turns off as it starts to go), so it goes down with it.
 */
function IOSLift({ rest, on, children }: { rest: number; on: boolean; children: ReactNode }) {
  const [riding, setRiding] = useState(on);
  if (on && !riding) setRiding(true);
  useEffect(() => {
    const hidden = KeyboardEvents.addListener('keyboardDidHide', () => setRiding(false));
    return () => hidden.remove();
  }, []);
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <KeyboardStickyView enabled={riding} offset={{ closed: 0, opened: rest - floating.keyboardGap }} style={{ paddingBottom: rest }}>
        {children}
      </KeyboardStickyView>
    </View>
  );
}

/** Moves its content from `rest` (above the tab bar) to `to` (above the keyboard), over a room's time. */
function useLift(rest: number, to: number | null) {
  const reduce = useReduceMotion();
  const [lift] = useState(() => new Animated.Value(0));
  const target = to === null ? 0 : to - rest;
  useEffect(() => {
    if (reduce) {
      lift.setValue(target);
      return;
    }
    const glide = Animated.timing(lift, { toValue: target, duration: motion.base, easing: roomCurve, useNativeDriver: Platform.OS !== 'web' });
    glide.start();
    return () => glide.stop();
  }, [target, reduce, lift]);
  return Animated.multiply(lift, -1);
}

/** Android: glides to where the keyboard will end as it starts to move, and back down as it goes. */
function AndroidLift({ rest, on, children }: { rest: number; on: boolean; children: ReactNode }) {
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    // Where it will end, each time: never a height kept from an earlier keyboard
    const show = KeyboardEvents.addListener('keyboardWillShow', (event) => setKeyboard(event.height));
    const shown = KeyboardEvents.addListener('keyboardDidShow', (event) => setKeyboard(event.height));
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => setKeyboard(0));
    return () => {
      show.remove();
      shown.remove();
      hide.remove();
    };
  }, []);
  const up = on && keyboard >= thinKeyboard;
  const translateY = useLift(rest, up ? keyboard + floating.keyboardGap : null);
  return (
    <Animated.View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

/**
 * Web: a phone's browser either shrinks the whole page for its keyboard (Chrome on Android: nothing is covered, and the
 * window's bottom is the keyboard's top) or only what is visible (iOS Safari: the keyboard covers the page's bottom).
 */
function WebLift({ rest, on, children }: { rest: number; on: boolean; children: ReactNode }) {
  // What the keyboard covers of the page, and how much the window shrank for it (both 0 until it is there: before
  // that the line stays where it is rather than dipping behind the tab bar)
  const [keyboard, setKeyboard] = useState({ covered: 0, shrunk: 0 });
  useEffect(() => {
    const viewport = typeof window === 'undefined' ? undefined : window.visualViewport;
    if (!viewport) return;
    let tallest = window.innerHeight;
    const measure = () => {
      // Without a field in focus there is no keyboard: the window is as tall as it is (turned, resized)
      const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? '');
      tallest = typing ? Math.max(tallest, window.innerHeight) : window.innerHeight;
      setKeyboard({ covered: Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)), shrunk: tallest - window.innerHeight });
    };
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    window.addEventListener('resize', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);
  const up = on && keyboard.covered + keyboard.shrunk >= thinKeyboard;
  const translateY = useLift(rest, up ? keyboard.covered + floating.keyboardGap : null);
  return (
    <Animated.View pointerEvents="box-none" style={{ paddingBottom: rest, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

// From 640px the chips keep to the line's width without scrolling (a mouse can't see a row scroll): the first few, whole
const wideChips = 3;

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  // From the top of what floats down behind the keyboard, past the window's sides on a phone
  scrim: { position: 'absolute', top: -24, bottom: -400 },
  // What rises above the line (Undo) and the chips over it keep the one gap of the dock to the line
  above: { paddingBottom: floating.lineGap },
  // While given, the row keeps a chip's height even with none in it, so what rests on it doesn't move as they come and go
  chips: { paddingBottom: floating.lineGap, minHeight: controlMetrics('small').height + floating.lineGap },
  chipsWide: { overflow: 'hidden' },
  // The tab bar's paper: its surface, hairline, pill and shadow; the line inside as far in as a row's box is in a list
  paper: {
    minHeight: controlHeight,
    justifyContent: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingStart: 14,
    paddingEnd: 18,
    ...shadow.floatingBar,
    ...(Platform.OS === 'web' ? ({ cursor: 'text' } as object) : {}),
  },
});
