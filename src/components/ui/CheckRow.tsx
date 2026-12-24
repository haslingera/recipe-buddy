import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Easing, Platform, Pressable, StyleSheet, Text as NativeText, View, type AccessibilityActionEvent } from 'react-native';

import { colors, fonts, motion, radius, spacing, textStyles } from '@/theme';

import { Appear, useReduceMotionNow } from './Appear';
import { haptics } from './haptics';
import { DrawnCheck } from './DrawnCheck';
import { hoverGroup, interaction, quietTouchPress } from './interaction';
import { controlMetrics, type ControlSize } from './size';
import { fillStyle, SurfaceContext, useFills } from './surface';
import { roomCurve } from './Presence';
import { Tappable } from './Tappable';
import { Text } from './Text';
import { Animated } from './animated';

type Props = {
  /** Shown before the label, e.g. a quantity "400 g"; bold unless `valueWeight` is regular. */
  value?: string;
  /**
   * strong (default): the value stands out, as amounts do while cooking. regular: it reads as part of the label, e.g. in
   * the grocery list, where the thing to buy matters more than how much.
   */
  valueWeight?: 'strong' | 'regular';
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** small: for a list that is read as much as it is ticked. As tall as a small button, with the same room around the mark on the left, above and below. */
  size?: ControlSize;
  /**
   * false: ticking means "chosen", not "done", so the text stays as it is (no line), e.g. when picking
   * what a step uses. The mark still fills and draws its check.
   */
  done?: boolean;
  /** A quieter line under the label, e.g. what another step uses of it. */
  hint?: string | null;
  /**
   * Quiet words right after the label, on its line, e.g. "(not vegan, try oat milk)" after an ingredient. There from
   * the start they just show; coming or going later they fade, and a line they make the label wrap to opens or closes
   * its room.
   */
  aside?: string | null;
  /**
   * A quiet figure at the end of the row, beside the first line, e.g. an ingredient's calories. It fades in when it
   * comes and out when it goes; the label makes room for it.
   */
  detail?: string | null;
  /**
   * A control at the end of the row, outside the checkbox, e.g. a stepper for the amount. The row shows its hover as a
   * whole, the control included, and its corners follow the control's. Such a row is 44px tall, room for a small
   * control with 4px around it. Pass null to keep that shape without a control, so the rows of one list look alike.
   */
  trailing?: ReactNode;
  /**
   * How big the trailing control is. small (default): a small control, in a 44px row. row: an `IconButton size="row"`
   * (28px), so the row stays as tall as its `size`, e.g. the grocery list's pencil and cross.
   */
  trailingSize?: 'small' | 'row';
  /**
   * Some of what it stands for are ticked, not all ("Select all" over a list): the mark fills and shows a dash instead
   * of the check. Ticking it then ticks all.
   */
  mixed?: boolean;
  /** Keeps the hover fill, while the menu its trailing control opened is on screen, so it is clear which row it is for. */
  held?: boolean;
  /** Holding the row (touch): something besides ticking, e.g. editing a grocery. Ticking stays the row's press. */
  onLongPress?: () => void;
  /**
   * Nothing to tick: what it stands for is left out (an ingredient the dish does without). The mark is a greyed box, the
   * label crossed out, and pressing the row does this instead, e.g. opens where it can come back.
   */
  onOutPress?: () => void;
  /** What holding it does, for a screen reader, which offers it as an action of the row. */
  longPressLabel?: string;
  /**
   * Pressing it leaves the focus where it is: a list one writes in while ticking (the grocery list's line keeps the
   * keyboard up). On iOS and Android the page's `keyboardShouldPersistTaps` does this already.
   */
  keepFocus?: boolean;
};

const AnimatedText = Animated.createAnimatedComponent(NativeText);
const native = Platform.OS !== 'web';

const mark = 24;
/** For what lines up with the marks and labels of a list (`AddButton besideChecks`). */
export const checkMarkSize = mark;
export const checkRowGap = spacing.m;
const checkSize = 20;
// A rounded square: soft corners like the rest of the kit, but clearly a box to tick
const markRadius = 9;
const markBorder = 2;
// The fill grows quickly and then settles; the line is drawn with an ease in and out
const growCurve = Easing.bezier(0.2, 0.7, 0.3, 1);
const drawCurve = Easing.bezier(0.45, 0, 0.25, 1);
// The check starts a little after the fill
const drawDelay = 80;
// How solid the text's color is once it looks like the muted one on the page: on iOS and Android a done label fades by
// its opacity, which the native driver can run, where the color of a text can only be changed by laying it out again
const green = (hex: string) => parseInt(hex.slice(3, 5), 16);
const doneOpacity = (green(colors.background) - green(colors.muted)) / (green(colors.background) - green(colors.text));

/**
 * A row to tick off: a rounded square mark, then the text. The whole row is the checkbox. Ticking grows the mark's fill from its
 * middle, and a moment later the check is drawn as a line along its own stroke; the text steps back. Unticking is the
 * same in reverse, a little quicker. Once done, the text is crossed out and turns muted, so what is still to do stands out.
 * The mark sits beside the first line of the text, also when the text wraps.
 */
export function CheckRow({
  value,
  valueWeight = 'strong',
  label,
  checked,
  onChange,
  size = 'default',
  done = true,
  hint,
  aside,
  detail,
  trailing,
  trailingSize = 'small',
  mixed = false,
  held = false,
  onLongPress,
  longPressLabel,
  onOutPress,
  keepFocus = false,
}: Props) {
  const { height, hitSlop } = controlMetrics(size);
  const small = size === 'small';
  const out = onOutPress !== undefined;
  const fills = useFills();
  // The mark is filled while ticked or partly ticked; the check is drawn only for ticked
  const { fill, draw } = useCheckProgress(checked, checked || mixed);
  // The mark's room on the left, as much as above and below it, so a hover reaches equally far past the mark on every
  // side and its corners run alongside the mark's
  const { start: room, end: reach, corners } = checkRowReach(size);

  // Done: crossed out and muted, so the rows still to do stand out. Chosen (done false): the text stays as it is
  // It fades with the mark's fill, so the colour moves with the tick instead of switching
  const stepsBack = done && !mixed;
  const color = out ? colors.muted : !native && stepsBack ? fill.interpolate({ inputRange: [0, 1], outputRange: [colors.text, colors.muted] }) : colors.text;
  const textStyle = [
    textStyles.body,
    styles.text,
    small && styles.smallText,
    { color },
    native && stepsBack ? { opacity: fill.interpolate({ inputRange: [0, 1], outputRange: [1, doneOpacity] }) } : null,
    ((done && checked) || out) && styles.crossed,
  ];
  const after = useAside(aside ?? null, label);
  const words = (
    <>
      {value ? (
        // In the color of the text around it
        <NativeText style={[styles.value, valueWeight === 'regular' && styles.regularValue, small && styles.smallText]}>{`${value} `}</NativeText>
      ) : null}
      {label}
    </>
  );
  // As much room above the first line as the row has around a single one, so a wrapped label or a hint keeps the mark
  // as far from the top as in a row of one line
  const lineHeight = small ? smallLine : line;

  const content = (
    // Mark and text are one block, centered in the row, with the mark beside the first line: a label that wraps grows
    // downwards and the mark stays at its top
    <View style={styles.line}>
      {/* Centred on the first line. A mark taller than the line (the small row's 23px line) reaches as far into the room
          below as above, so the block is as tall as the line and the row exactly its height (36, like a `ListLine`) */}
      <View style={{ marginTop: (lineHeight - mark) / 2, marginBottom: Math.min(0, (lineHeight - mark) / 2) }}>
        {out ? <View style={[styles.mark, styles.out]} /> : <MarkBox fill={fill} draw={draw} dash={mixed && !checked} />}
      </View>
      <View style={styles.content}>
        <Animated.View style={after.room}>
          <AnimatedText style={textStyle}>
            {words}
            {after.text ? <AnimatedText style={[styles.aside, { color: after.color }]}>{` ${after.text}`}</AnimatedText> : null}
          </AnimatedText>
        </Animated.View>
        {after.measuring ? (
          // How tall the label is without the words coming and with them, out of sight
          <View style={styles.measure} pointerEvents="none" aria-hidden>
            <NativeText style={[textStyles.body, styles.text, small && styles.smallText]} onLayout={(event) => after.measured('without', event.nativeEvent.layout.height)}>
              {words}
            </NativeText>
            <NativeText style={[textStyles.body, styles.text, small && styles.smallText]} onLayout={(event) => after.measured('with', event.nativeEvent.layout.height)}>
              {words}
              <NativeText style={styles.aside}>{` ${after.measuring}`}</NativeText>
            </NativeText>
          </View>
        ) : null}
        {hint ? <Text variant="hint">{hint}</Text> : null}
      </View>
      <RowDetail text={detail ?? null} lineHeight={lineHeight} />
    </View>
  );
  const press = {
    // The tick is what a press shows: on touch the shade waits for a finger that stays
    ...quietTouchPress,
    // On the web a press doesn't take the focus from a field being written in (the keyboard stays up)
    ...(keepFocus && Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {}),
    ...(out
      ? { ...(Platform.OS === 'web' ? ({ dataSet: { rowPress: 'true' } } as object) : {}), accessibilityRole: 'button' as const, accessibilityLabel: [[value, label].filter(Boolean).join(' '), hint].filter(Boolean).join(', ') }
      : {
          accessibilityRole: 'checkbox' as const,
          accessibilityState: { checked: mixed && !checked ? ('mixed' as const) : checked },
          'aria-checked': mixed && !checked ? ('mixed' as const) : checked,
        }),
    onPress: () => {
      haptics.select();
      if (out) onOutPress();
      else onChange(!checked);
    },
    onLongPress: onLongPress
      ? () => {
          haptics.tap();
          onLongPress();
        }
      : undefined,
    ...(onLongPress && longPressLabel
      ? { accessibilityActions: [{ name: 'longpress', label: longPressLabel }], onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => (nativeEvent.actionName === 'longpress' ? onLongPress() : undefined) }
      : {}),
    hitSlop,
  };

  // Row-sized buttons keep the row as tall as its size; a small control makes it a small control's row
  const trail = trailingSize === 'row' ? { height, room } : trailingRow.small;
  if (trailing !== undefined) {
    // The row is the hover, as one shape around the checkbox part and the control; the control takes the darker fill
    return (
      <View
        {...hoverGroup.row('pill')}
        // As tall as a small control with its room around it, stepper or not, and the mark as far in as it is from the
        // top and bottom, so every row of the list looks alike
        style={[
          styles.row,
          styles.withTrailing,
          // Row-sized buttons: every corner the mark's plus the room around it
          trailingSize === 'row' && { borderTopLeftRadius: markRadius + room, borderBottomLeftRadius: markRadius + room, borderTopRightRadius: markRadius + room, borderBottomRightRadius: markRadius + room },
          { minHeight: trail.height, paddingVertical: (trail.height - lineHeight) / 2, paddingStart: trail.room, marginStart: -trail.room,
            // A row of buttons reaches as far past the content's edge as a plain row does, so both end together
            marginEnd: trailingSize === 'row' ? -reach : -trailingInset },
          // As much room after the last button as above and below it, in a row of either size (4 in a 36px row, 10 in 48)
          // Beside the first line, like the mark, when the text takes several
          trailingSize === 'row' && { paddingEnd: (trail.height - rowButton) / 2, alignItems: 'flex-start' },
          held && fillStyle('hovered', fills),
        ]}
      >
        <Pressable
          {...press}
          // Reaches out over the row's room above, below and before it: the whole row ticks, not just its middle
          style={[
            styles.checkPart,
            {
              marginVertical: -(trail.height - lineHeight) / 2,
              paddingVertical: (trail.height - lineHeight) / 2,
              marginStart: -trail.room,
              paddingStart: trail.room,
            },
          ]}
        >
          {content}
        </Pressable>
        {trailing ? (
          <SurfaceContext.Provider value="filled">
            {/* Row-sized buttons are taller than a small row's line: they reach into its room rather than making it taller */}
            {trailingSize === 'row' ? <View style={{ marginVertical: -Math.max(0, rowButton - lineHeight) / 2 }}>{trailing}</View> : trailing}
          </SurfaceContext.Provider>
        ) : null}
      </View>
    );
  }

  return (
    <Pressable
      {...press}
      style={(state) => [
        styles.row,
        // Pulled back by its own padding, so the mark sits on the content's left edge (as in a Tappable row). Its
        // corners are the mark's plus the room around it
        { minHeight: height, paddingVertical: (height - lineHeight) / 2, paddingStart: room, marginStart: -room, paddingEnd: reach, marginEnd: -reach, borderRadius: corners },
        fillStyle(interaction(state), fills),
      ]}
    >
      {content}
    </Pressable>
  );
}

/**
 * The mark of a `CheckRow` on its own, ticked or not, with the same fill and drawn check: for a row that is ticked by
 * pressing it as a whole, like a recipe in the overview while several are selected. Shown only, nothing to press.
 */
export function CheckMark({ checked }: { checked: boolean }) {
  const { fill, draw } = useCheckProgress(checked, checked);
  return <MarkBox fill={fill} draw={draw} dash={false} />;
}

/** How far the mark is filled (animated) and its check drawn (0 to 1), following `checked` and `filled`. */
function useCheckProgress(checked: boolean, filled: boolean) {
  const still = useReduceMotionNow();
  const [fill] = useState(() => new Animated.Value(filled ? 1 : 0));
  const [draw] = useState(() => new Animated.Value(checked ? 1 : 0));
  // Where they are going (or are): a row that arrives already ticked, or isn't, doesn't animate to where it is, which
  // would run every frame for a third of a second, for every row on the page (a render of each mark on the web)
  const target = useRef({ fill: filled, draw: checked });
  useEffect(() => {
    if (target.current.fill === filled && target.current.draw === checked) return;
    target.current = { fill: filled, draw: checked };
    if (still()) {
      fill.setValue(filled ? 1 : 0);
      draw.setValue(checked ? 1 : 0);
      return;
    }
    // Ticking: the fill grows and the check follows a moment later. Unticking: both leave together, quickly
    const timing = (value: Animated.Value, on: boolean, delay: number, easing: (input: number) => number) =>
      Animated.timing(value, {
        toValue: on ? 1 : 0,
        duration: on ? motion.base : motion.back,
        delay: on ? delay : 0,
        easing,
        useNativeDriver: native,
      });
    const animation = Animated.parallel([timing(fill, filled, 0, growCurve), timing(draw, checked, drawDelay, drawCurve)]);
    animation.start();
    return () => animation.stop();
  }, [checked, filled, still, fill, draw]);

  return { fill, draw };
}

function MarkBox({ fill, draw, dash }: { fill: Animated.Value; draw: Animated.Value; dash: boolean }) {
  return (
    // Layers that fade and grow rather than colors that change: only transform and opacity move, which the native driver
    // runs, however busy the page is with what the tick changed
    <View style={styles.mark}>
      <View style={[styles.frame, styles.frameOff]} />
      <Animated.View style={[styles.frame, styles.frameOn, { opacity: fill }]} />
      <Animated.View style={[styles.fill, { transform: [{ scale: fill }] }]} />
      {/* The growing fill is what shows until it is full; then the mark itself is solid, with no hairline at the edge */}
      <Animated.View style={[styles.frame, styles.solid, { opacity: fill.interpolate({ inputRange: [0, 0.98, 1], outputRange: [0, 0, 1] }) }]} />
      {/* In a view of its own, so it is painted over the fill, which is positioned */}
      <View style={styles.check}>
        {dash ? <View style={styles.dash} /> : <DrawnCheck size={checkSize} color={colors.onAccent} progress={draw} />}
      </View>
    </View>
  );
}

// The room between a control at the end of the row and the row's edge. The row's corners are the control's corners
// plus this room, so the two curves run alongside each other
const trailingInset = spacing.xs;
// A row with a trailing control: the small control and its room above and below
const rowHeight = controlMetrics('small').height + 2 * trailingInset;
const rowRoom = (rowHeight - mark) / 2;
const trailingRow = { small: { height: rowHeight, room: rowRoom } };
/** Above and below the mark of a row of this size (also with `trailingSize="row"`): half the step between two marks. */
export const checkRowMarkRoom = (size: ControlSize) => (controlMetrics(size).height - mark) / 2;
/**
 * How far a row of this size (without a small control at its end) reaches past the content's edges, and its corners: at
 * the start by the mark's room. A default row reaches as far at the end, so its fill is as far from both sides of the
 * window; a small one ends where the `Tappable` rows around it do. `SwipeAway` draws its shape by it too.
 */
export const checkRowReach = (size: ControlSize) => {
  const room = checkRowMarkRoom(size);
  return { start: room, end: size === 'small' ? Tappable.inset : room, corners: markRadius + room };
};
/** Above and below a small row's mark. */
export const rowMarkRoom = checkRowMarkRoom('small');
// The line heights of the text, default and small
const line = 24;
const smallLine = 23;
// The height of an `IconButton size="row"`
const rowButton = 28;

/** The figure at the end of a row: fades in, and out again before it is gone (at once with reduced motion). */
function RowDetail({ text, lineHeight }: { text: string | null; lineHeight: number }) {
  const still = useReduceMotionNow();
  // The last text shown, kept while it fades out
  const [shown, setShown] = useState(text);
  if (text && text !== shown) setShown(text);
  useEffect(() => {
    if (text || !shown) return;
    const timer = setTimeout(() => setShown(null), still() ? 0 : motion.base);
    return () => clearTimeout(timer);
  }, [text, shown, still]);
  if (!shown) return null;
  return (
    <Appear distance={0} leaving={!text}>
      <Text variant="hint" style={[styles.detail, { lineHeight }]}>
        {shown}
      </Text>
    </Appear>
  );
}

/**
 * The words after a label (`aside`). Those there from the start just show. Those that come or go later are first
 * measured with the label, then fade while the room of a line they add opens or closes. With another label (a swapped
 * ingredient) they change along with it, at once: the row says something else altogether.
 */
function useAside(aside: string | null, label: string) {
  const still = useReduceMotionNow();
  const [given, setGiven] = useState(aside);
  const [of, setOf] = useState(label);
  // What stands in the row: words that go stay until their room has closed
  const [text, setText] = useState(aside);
  const [going, setGoing] = useState(false);
  const [phase, setPhase] = useState<'rest' | 'measuring' | 'moving'>('rest');
  const [heights, setHeights] = useState<{ without?: number; with?: number }>({});
  const [progress] = useState(() => new Animated.Value(1));
  // The two heights come one after the other, as they are laid out
  const sizes = useRef<{ without?: number; with?: number }>({});
  if (aside !== given || label !== of) {
    const moves = label === of && (!aside || !text || going);
    setGiven(aside);
    setOf(label);
    setHeights({});
    setGoing(moves && !aside);
    if (aside || !moves) setText(aside);
    setPhase(moves ? 'measuring' : 'rest');
  }
  const rest = useCallback(() => {
    setPhase('rest');
    setGoing(false);
    if (going) setText(null);
  }, [going]);
  useEffect(() => {
    if (phase !== 'measuring') return;
    // Never held up: with reduced motion, or not measured in time, they show or go at once
    const timer = setTimeout(() => {
      sizes.current = {};
      rest();
    }, still() ? 0 : 2 * motion.base);
    return () => clearTimeout(timer);
  }, [phase, still, rest]);
  const measured = (which: 'without' | 'with', height: number) => {
    const both = { ...sizes.current, [which]: height };
    sizes.current = both;
    if (phase !== 'measuring' || both.without === undefined || both.with === undefined || still()) return;
    progress.setValue(going ? 1 : 0);
    sizes.current = {};
    setHeights(both);
    setPhase('moving');
  };
  useEffect(() => {
    if (phase !== 'moving') return;
    const move = Animated.timing(progress, { toValue: going ? 0 : 1, duration: motion.base, easing: roomCurve, useNativeDriver: false });
    move.start(({ finished }) => finished && rest());
    return () => move.stop();
  }, [phase, going, progress, rest]);
  const moving = phase === 'moving';
  const { without, with: full } = heights;
  return {
    text: phase === 'measuring' && !going ? null : text,
    /** The words to measure the label with, while that is needed. */
    measuring: phase === 'measuring' ? text : null,
    measured,
    color: moving ? progress.interpolate({ inputRange: [0, 1], outputRange: [`${colors.muted}00`, colors.muted] }) : colors.muted,
    room: moving && without !== undefined && full !== undefined && full > without ? [styles.opening, { height: progress.interpolate({ inputRange: [0, 1], outputRange: [without, full] }) }] : null,
  };
}

const styles = StyleSheet.create({
  aside: { fontFamily: fonts.body },
  measure: { position: 'absolute', left: 0, right: 0, top: 0, opacity: 0 },
  opening: { overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
  },
  mark: {
    width: mark,
    height: mark,
    borderRadius: markRadius,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // The green, growing from the middle of the mark
  // Inside the border, so its corners follow the mark's inner curve
  fill: { position: 'absolute', top: markBorder, bottom: markBorder, left: markBorder, right: markBorder, borderRadius: markRadius - markBorder, backgroundColor: colors.green },
  frame: { ...StyleSheet.absoluteFill, borderRadius: markRadius },
  frameOff: { borderWidth: markBorder, borderColor: colors.borderStrong },
  frameOn: { borderWidth: markBorder, borderColor: colors.green },
  solid: { backgroundColor: colors.green },
  check: { width: checkSize, height: checkSize, alignItems: 'center', justifyContent: 'center' },
  // Can't be ticked
  out: { borderWidth: markBorder, borderColor: colors.border, backgroundColor: colors.track },
  // The dash of a partly ticked mark: as wide and as thick as the check's line
  dash: { width: 12, height: 2.4, borderRadius: 1.2, backgroundColor: colors.onAccent },
  line: { flex: 1, flexDirection: 'row', alignItems: 'flex-start', gap: checkRowGap },
  content: { flex: 1 },
  // Figures of one width, so a column of them reads evenly
  detail: { fontVariant: ['tabular-nums'] },
  // The corners at the start follow the mark, those at the end the control, each with the room around it
  withTrailing: {
    paddingEnd: trailingInset,
    borderTopLeftRadius: markRadius + rowRoom,
    borderBottomLeftRadius: markRadius + rowRoom,
    borderTopRightRadius: radius.small + trailingInset,
    borderBottomRightRadius: radius.small + trailingInset,
  },
  checkPart: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.m, alignSelf: 'stretch' },
  text: { fontSize: 17, lineHeight: line },
  value: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: line },
  regularValue: { fontFamily: fonts.body },
  // The size of the page's body text, so a list of these reads like the rest of the recipe
  smallText: { fontSize: 16, lineHeight: smallLine },
  crossed: { textDecorationLine: 'line-through' },
});
