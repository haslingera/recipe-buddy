import { useEffect, useRef, useState } from 'react';
import { Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { useShowRowToast, type FloatingKind, type ToastAction } from './floating';
import { haptics } from './haptics';
import { CheckDrawing } from './icons';
import { instantPress, interaction } from './interaction';
import { Text } from './Text';
import { Animated } from './animated';

type Props = {
  visible: boolean;
  title: string;
  /** A quieter line under the title, e.g. what to do next. */
  text?: string;
  /**
   * Something to press at the toast's end, e.g. Undo after a removal: light and underlined on the dark toast. Only the
   * action takes presses; the rest of the toast lets them through.
   */
  action?: ToastAction;
  /**
   * The page has the floating tab bar: on a phone the toast is as wide as the bar and as round, as far above it as it
   * is from the window's sides; from 640px it is centered above the bar and as wide as its text. With an add button
   * (`action`), on a phone the toast takes the button's row and the button slides out while it is there.
   */
  floating?: FloatingKind;
  /**
   * The tab bar's own copy of a floating toast, which it draws above the fade behind it: as wide as the bar (`row`, a
   * phone; `replace` where it takes the add button's place, so it waits a moment for the button to slide out), or
   * centered above the bar (`above`).
   */
  inBar?: 'row' | 'replace' | 'above';
};

const native = Platform.OS !== 'web';
const curve = Easing.bezier(0.2, 0.7, 0.3, 1);
const drawCurve = Easing.bezier(0.45, 0, 0.25, 1);
// How far it rises into place
const rise = 24;
const disc = 36;
// The check is drawn a moment after the toast has come up
const drawDelay = 180;
// In the add button's row, the toast comes up once the button has started to slide away
const replaceDelay = 90;

/**
 * A short message that rises from the bottom of the window, stays a while and sinks away: a dark pill with a green disc
 * and a check drawn in it, a title and optionally a line under it. It tells what just happened ("6 ingredients copied")
 * and what to do next, and can offer one thing to do about it (`action`, e.g. Undo); it is not for errors. The screen decides how long it is `visible`
 * (`motion.toast`). Place it in the screen's own view, after its content: it floats over everything at the bottom.
 */
export function Toast(props: Props) {
  // Over the floating controls the tab bar draws it, above the fade behind the bar that covers the page
  const handedOver = Boolean(props.floating) && !props.inBar;
  useShowRowToast(
    handedOver && props.visible && props.floating ? { title: props.title, text: props.text, kind: props.floating, action: props.action } : null,
  );
  if (handedOver) return null;
  return <ToastView {...props} />;
}

function ToastView({ visible, title, text, action, inBar }: Props) {
  const reduce = useReduceMotion();
  const inActionRow = inBar === 'row' || inBar === 'replace';
  const replacing = inBar === 'replace';
  const [shown] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [line] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [drawn, setDrawn] = useState(visible ? 1 : 0);
  // What was last said, kept while the toast sinks away
  const [kept, setKept] = useState({ title, text, action: action?.label });
  if (visible && (kept.title !== title || kept.text !== text || kept.action !== action?.label)) setKept({ title, text, action: action?.label });
  // The newest handler while it shows, so Undo always undoes the latest removal, even under the same title
  const press = useRef(action?.onPress);
  useEffect(() => {
    if (visible) press.current = action?.onPress;
  }, [visible, action?.onPress]);
  // Taken off the screen once it has gone, so it never covers anything
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  // With nothing to animate, it is gone at once
  else if (!visible && mounted && reduce) setMounted(false);

  useEffect(() => {
    const id = line.addListener(({ value }) => setDrawn(value));
    return () => line.removeListener(id);
  }, [line]);

  useEffect(() => {
    if (reduce) {
      shown.setValue(visible ? 1 : 0);
      line.setValue(visible ? 1 : 0);
      return;
    }
    const arrive = visible;
    const animation = Animated.parallel([
      Animated.timing(shown, { toValue: arrive ? 1 : 0, duration: arrive ? motion.base : motion.back, delay: arrive && replacing ? replaceDelay : 0, easing: curve, useNativeDriver: native }),
      Animated.timing(line, { toValue: arrive ? 1 : 0, duration: arrive ? motion.base : motion.back, delay: arrive ? drawDelay + (replacing ? replaceDelay : 0) : 0, easing: drawCurve, useNativeDriver: false }),
    ]);
    animation.start(({ finished }) => {
      if (finished && !arrive) setMounted(false);
    });
    return () => animation.stop();
  }, [visible, reduce, shown, line, replacing]);

  // With a keyboard, Cmd+Z or Ctrl+Z does what the action says while the toast shows, unless a text field is being typed in
  const hasAction = Boolean(kept.action);
  useEffect(() => {
    if (Platform.OS !== 'web' || !visible || !hasAction) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing || event.shiftKey || event.altKey || event.key.toLowerCase() !== 'z' || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      press.current?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visible, hasAction]);

  if (!mounted) return null;
  return (
    <View
      pointerEvents={kept.action ? 'box-none' : 'none'}
      style={[styles.place, inBar && styles.inBar, inActionRow && styles.inRow]}
    >
      <Animated.View
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        pointerEvents={kept.action && visible ? 'box-none' : 'none'}
        style={[
          styles.toast,
          inActionRow && styles.toastInRow,
          { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [rise, 0] }) }] },
        ]}
      >
        <View style={styles.disc}>
          <CheckDrawing size={20} color={colors.onAccent} progress={drawn} />
        </View>
        <View style={styles.texts}>
          {/* One line: a long name ends in an ellipsis rather than turning the pill into a tall capsule */}
          <Text variant="bodyStrong" color={colors.onAccent} numberOfLines={1}>
            {kept.title}
          </Text>
          {kept.text ? (
            <Text variant="hint" color={colors.border}>
              {kept.text}
            </Text>
          ) : null}
        </View>
        {kept.action ? (
          <Pressable
            {...instantPress}
            accessibilityRole="button"
            onPress={() => {
              haptics.tap();
              press.current?.();
            }}
            hitSlop={spacing.xs}
            // Hover and pressed are a light wash on the dark toast, as for a button on the accent
            style={(state) => [styles.action, interaction(state) === 'pressed' ? styles.actionPressed : interaction(state) === 'hovered' ? styles.actionHovered : null]}
          >
            <Text variant="bodyStrong" color={colors.onAccent} numberOfLines={1} style={styles.actionLabel}>
              {kept.action}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

/** How tall a toast is with its title on one line (its disc and the padding around it), e.g. for the room a page keeps for it. */
export const toastHeight = 2 * spacing.m + disc;

const styles = StyleSheet.create({
  place: { position: 'absolute', start: 0, end: 0, bottom: spacing.xl, alignItems: 'center', paddingHorizontal: spacing.l },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    maxWidth: '100%',
    paddingVertical: spacing.m,
    paddingStart: spacing.m,
    paddingEnd: spacing.l + spacing.xs,
    borderRadius: radius.medium,
    backgroundColor: colors.text,
    ...shadow.raised,
  },
  // As wide as the bar and as round
  inBar: { position: 'relative', bottom: 0 },
  inRow: { alignItems: 'stretch', paddingHorizontal: 0 },
  toastInRow: { borderRadius: radius.pill, paddingStart: spacing.s + spacing.xs },
  disc: { width: disc, height: disc, borderRadius: disc / 2, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  texts: { flexShrink: 1, flexGrow: 1 },
  // At the end, with room around its label for the wash and for a finger
  action: { marginStart: spacing.xs, paddingVertical: spacing.xs, paddingHorizontal: spacing.s, marginEnd: -spacing.s, borderRadius: radius.pill },
  actionHovered: { backgroundColor: colors.onAccentWashHover },
  actionPressed: { backgroundColor: colors.onAccentWashPressed },
  actionLabel: { textDecorationLine: 'underline' },
});
