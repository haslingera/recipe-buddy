import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Easing, Platform, Pressable, ScrollView, StyleSheet, Text as NativeText, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors, floating, fonts, motion, radius, shadow, spacing } from '@/theme';


import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { haptics } from './haptics';
import { IconButton } from './IconButton';
import { PauseIcon, PlayIcon, XIcon } from './icons';
import { OnTop } from './OnTop';
import { roomCurve } from './Presence';
import { insetFocusRing } from './focusRing';
import { instantPress, interaction } from './interaction';
import { Text } from './Text';
import { TooltipBubble } from './TooltipBubble';
import { Animated } from './animated';

/**
 * How far a timer has come, as a ring that fills clockwise in mustard (information from the app). On the accent (a
 * timer that is up) or the dark chip its track is a light wash.
 */
export function TimerRing({ progress, size = 32, onDark = false }: { progress: number; size?: number; onDark?: boolean }) {
  const stroke = size >= 30 ? 4 : 3;
  const r = (size - stroke) / 2;
  const length = 2 * Math.PI * r;
  const done = Math.min(1, Math.max(0, progress));
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <Circle cx={size / 2} cy={size / 2} r={r} fill="none" strokeWidth={stroke} stroke={onDark ? colors.onAccentWashHover : colors.track} />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        strokeWidth={stroke}
        stroke={colors.mustard}
        strokeLinecap="round"
        strokeDasharray={`${length} ${length}`}
        strokeDashoffset={length * (1 - done)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  );
}

export type TimeLinkState = 'idle' | 'running' | 'done';

/**
 * A time in a step's text that starts a timer ("8–10 minutes"), written into the text: the time in the accent,
 * underlined, with no icon (a stopwatch beside it made the text look crowded). While its timer runs it takes the text
 * color (nothing more to press), and once it is up the accent again without the line. Put it inside a `Text`, whose
 * size it takes. With a mouse, hovering it (or reaching it with the keyboard) shows what it does in a tooltip
 * (`TooltipBubble`, "Start a timer for 8–10 minutes"), above the time where it sits in the line: a piece of text has
 * no box of its own to hang it on, so it is placed from where the time is in the window, and goes on scrolling.
 */
export function TimeLink({ label, state, onPress, accessibilityLabel }: { label: string; state: TimeLinkState; onPress: () => void; accessibilityLabel: string }) {
  const color = state === 'running' ? colors.text : colors.accent;
  const ref = useRef<ComponentRef<typeof NativeText>>(null);
  const [tip, setTip] = useState<{ x: number; y: number } | null>(null);
  const idle = state === 'idle';
  useEffect(() => {
    if (Platform.OS !== 'web' || !idle) return;
    const element = ref.current as unknown as HTMLElement | null;
    if (!element?.addEventListener) return;
    const show = () => {
      // Above the time's first line, in its middle
      const line = element.getClientRects()[0] ?? element.getBoundingClientRect();
      setTip({ x: line.left + line.width / 2, y: line.top });
    };
    const hide = () => setTip(null);
    const onFocus = () => {
      if (element.matches(':focus-visible')) show();
    };
    element.addEventListener('mouseenter', show);
    element.addEventListener('mouseleave', hide);
    element.addEventListener('focus', onFocus);
    element.addEventListener('blur', hide);
    document.addEventListener('scroll', hide, { capture: true, passive: true });
    return () => {
      setTip(null);
      element.removeEventListener('mouseenter', show);
      element.removeEventListener('mouseleave', hide);
      element.removeEventListener('focus', onFocus);
      element.removeEventListener('blur', hide);
      document.removeEventListener('scroll', hide, { capture: true });
    };
  }, [idle]);
  return (
    <NativeText
      ref={ref}
      accessibilityRole={idle ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      onPress={
        idle
          ? () => {
              haptics.tap();
              setTip(null);
              onPress();
            }
          : undefined
      }
      style={[styles.link, { color }, idle && styles.underline]}
    >
      {label}
      {tip ? (
        // A point at the time's top middle, the bubble above it, over everything (only on the web)
        <OnTop>
          <View pointerEvents="none" style={[styles.tipAt, { left: tip.x, top: tip.y }]}>
            <TooltipBubble label={accessibilityLabel} />
          </View>
        </OnTop>
      ) : null}
    </NativeText>
  );
}

type StepTimerLabels = {
  pause: string;
  resume: string;
  stop: string;
  addMinute: string;
  /** "+2 min": the rest of a range, once the time is up. */
  rest?: string;
  done: string;
};

type StepTimerProps = {
  /** What is left ("7:42"), or what to do once it is up ("Check now"). */
  title: string;
  /** "of 8–10 minutes", "Paused · of 8–10 minutes", "or up to 2 min more". */
  caption: string;
  progress: number;
  /** Up: the accent, a gentle pulse until something is pressed. */
  done: boolean;
  paused: boolean;
  labels: StepTimerLabels;
  onPause: () => void;
  onResume: () => void;
  onAddMinute: () => void;
  onRest?: () => void;
  onStop: () => void;
};

/**
 * A timer in its step, under the text that started it: the ring, what is left in large figures with the time the step
 * gave under it, and pause, one more minute and stop. Once it is up it turns the accent (something wants doing) and
 * pulses gently, with one more minute, the rest of a range and Done.
 */
export function StepTimer({ title, caption, progress, done, paused, labels, onPause, onResume, onAddMinute, onRest, onStop }: StepTimerProps) {
  const reduce = useReduceMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!done || reduce) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [done, reduce, pulse]);

  return (
    <View style={styles.timerBox} accessibilityLiveRegion={done ? 'assertive' : 'none'}>
      {/* The pulse is a soft halo around the bar, so the bar itself stays still and readable */}
      {done ? <Animated.View pointerEvents="none" style={[styles.halo, { opacity: pulse }]} /> : null}
      <View style={[styles.timer, done && styles.timerDone]}>
        <TimerRing progress={progress} onDark={done} />
        <View style={styles.timerText}>
          <Text style={styles.left} color={done ? colors.onAccent : colors.text} numberOfLines={1}>
            {title}
          </Text>
          <Text variant="hint" color={done ? colors.onAccent : colors.muted} numberOfLines={1}>
            {caption}
          </Text>
        </View>
        <View style={styles.timerButtons}>
          {done ? (
            <>
              <Button variant="secondary" size="small" inverse label={labels.addMinute} onPress={onAddMinute} />
              {labels.rest && onRest ? <Button variant="secondary" size="small" inverse label={labels.rest} onPress={onRest} /> : null}
              <Button variant="secondary" size="small" inverse label={labels.done} onPress={onStop} />
            </>
          ) : (
            <>
              <IconButton size="small" icon={paused ? PlayIcon : PauseIcon} label={paused ? labels.resume : labels.pause} onPress={paused ? onResume : onPause} />
              <Button variant="secondary" size="small" label={labels.addMinute} onPress={onAddMinute} />
              <IconButton size="small" tone="muted" icon={XIcon} label={labels.stop} onPress={onStop} />
            </>
          )}
        </View>
      </View>
    </View>
  );
}

export type TimerChip = {
  key: string;
  /** "Step 1 · 7:42" */
  label: string;
  /** Read out: "Shakshuka, step 1, 7 minutes left". */
  accessibilityLabel: string;
  progress: number;
  done: boolean;
  onPress: () => void;
};

/**
 * Timers out of view, as small dark chips in one row at the bottom of the window (above the tab bar): each a ring and
 * "Step 1 · 7:42", in the order of the steps. Never stacked: when they don't fit the row scrolls sideways; while they
 * do they are centered. A chip rises into place as its timer leaves view and sinks away as it comes back (its room
 * closing, so the others close up), and one that is up pulses like its row. Pressing one brings its step into view.
 */
export function TimerChips({ chips }: { chips: TimerChip[] }) {
  // The row's own width: the chips are centered within it while they fit, and scroll once they don't. Centering with
  // flexGrow and justifyContent instead keeps the row from scrolling on Android, which centers what overflows too
  const [width, setWidth] = useState(0);
  const [previous, setPrevious] = useState(chips);
  const [leaving, setLeaving] = useState<{ chip: TimerChip; after: string | null }[]>([]);
  const [initial] = useState(() => new Set(chips.map((chip) => chip.key)));

  // As in `Presence`: compared while rendering, so a chip that goes never drops out for a frame
  if (previous !== chips) {
    const present = new Set(chips.map((chip) => chip.key));
    const gone = previous
      .map((chip, index) => ({ chip, after: index > 0 ? previous[index - 1].key : null }))
      .filter((item) => !present.has(item.chip.key) && !leaving.some((other) => other.chip.key === item.chip.key));
    setPrevious(chips);
    if (gone.length) setLeaving([...leaving.filter((item) => !present.has(item.chip.key)), ...gone]);
  }

  const all: { chip: TimerChip; leaving: boolean }[] = chips.map((chip) => ({ chip, leaving: false }));
  for (const item of leaving) {
    if (all.some((other) => other.chip.key === item.chip.key)) continue;
    const at = item.after === null ? 0 : all.findIndex((other) => other.chip.key === item.after) + 1;
    all.splice(at, 0, { chip: item.chip, leaving: true });
  }

  if (!all.length) return null;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={styles.chipRow}
      contentContainerStyle={[styles.chips, width ? { minWidth: width } : null]}
    >
      {all.map((item) => (
        <ChipItem
          key={item.chip.key}
          chip={item.chip}
          enters={!initial.has(item.chip.key)}
          leaving={item.leaving}
          onGone={() => setLeaving((list) => list.filter((other) => other.chip.key !== item.chip.key))}
        />
      ))}
    </ScrollView>
  );
}

// How far a chip rises as it comes, and sinks as it goes
const chipRise = 16;

function ChipItem({ chip, enters, leaving, onGone }: { chip: TimerChip; enters: boolean; leaving: boolean; onGone: () => void }) {
  const reduce = useReduceMotion();
  // Solid and in place (1) or below and clear (0); the room it takes in the row follows separately, as it can't run natively
  const [shown] = useState(() => new Animated.Value(enters && !reduce ? 0 : 1));
  const [room] = useState(() => new Animated.Value(enters && !reduce ? 0 : 1));
  const [chipWidth, setChipWidth] = useState(0);
  const [pulse] = useState(() => new Animated.Value(0));
  const measured = chipWidth > 0;
  const [settled, setSettled] = useState(!enters || reduce);

  useEffect(() => {
    if (leaving || settled || !measured) return;
    const arrive = Animated.parallel([
      Animated.timing(room, { toValue: 1, duration: motion.base, easing: roomCurve, useNativeDriver: false }),
      Animated.timing(shown, { toValue: 1, duration: motion.base, delay: 40, easing: Easing.out(Easing.cubic), useNativeDriver: false }),
    ]);
    arrive.start(({ finished }) => finished && setSettled(true));
    return () => arrive.stop();
  }, [leaving, settled, measured, room, shown]);

  useEffect(() => {
    if (!leaving) return;
    if (reduce) {
      onGone();
      return;
    }
    const go = Animated.parallel([
      Animated.timing(shown, { toValue: 0, duration: motion.back, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.timing(room, { toValue: 0, duration: motion.base, delay: 60, easing: roomCurve, useNativeDriver: false }),
    ]);
    go.start(({ finished }) => finished && onGone());
    return () => go.stop();
    // onGone is new on every render; the chip goes once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leaving, reduce, room, shown]);

  useEffect(() => {
    if (!chip.done || reduce || leaving) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [chip.done, reduce, leaving, pulse]);

  const moving = !settled || leaving;
  return (
    <Animated.View
      pointerEvents={leaving ? 'none' : 'box-none'}
      aria-hidden={leaving || undefined}
      // The room in the row opens and closes, so the other chips glide aside instead of jumping
      style={[
        styles.chipSlot,
        moving && measured
          ? { width: room.interpolate({ inputRange: [0, 1], outputRange: [0, chipWidth] }), overflow: 'visible' }
          : null,
      ]}
    >
      <Animated.View
        onLayout={leaving ? undefined : (event) => setChipWidth(event.nativeEvent.layout.width)}
        style={[
          styles.chipBox,
          moving
            ? { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [chipRise, 0] }) }] }
            : null,
        ]}
      >
        {chip.done ? <Animated.View pointerEvents="none" style={[styles.chipHalo, { opacity: pulse }]} /> : null}
        <Pressable
          {...instantPress}
          {...insetFocusRing}
          accessibilityRole="button"
          accessibilityLabel={chip.accessibilityLabel}
          onPress={() => {
            haptics.tap();
            chip.onPress();
          }}
          style={(state) => {
            const current = interaction(state);
            // Hover never lightens, and the dark chip can't darken: pressing sinks it a little instead
            return [styles.chip, chip.done && styles.chipDone, chip.done && current && styles.chipDoneActive, current === 'pressed' && styles.chipPressed];
          }}
        >
          <TimerRing size={22} progress={chip.progress} onDark />
          <Text style={styles.chipLabel} color={colors.onAccent} numberOfLines={1}>
            {chip.label}
          </Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

// Above and below the chips, for their shadow
const chipRoom = 14;

const styles = StyleSheet.create({
  // Where a time's tooltip hangs from: fixed to the window, as it is placed from where the time is there
  tipAt: { position: 'fixed' as 'absolute', width: 0, height: 0, zIndex: 1000 },
  link: { fontFamily: fonts.bodySemiBold },
  underline: { textDecorationLine: 'underline', textDecorationColor: colors.accentWash },
  timerBox: { position: 'relative' },
  halo: {
    position: 'absolute',
    top: -6,
    bottom: -6,
    left: -6,
    right: -6,
    borderRadius: radius.medium + 6,
    backgroundColor: colors.accentWash,
  },
  timer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    paddingVertical: spacing.s,
    paddingStart: spacing.m,
    paddingEnd: spacing.s,
    borderRadius: radius.medium,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  timerDone: { backgroundColor: colors.accent, borderColor: colors.accent },
  timerText: { flex: 1, minWidth: 0 },
  left: { fontFamily: fonts.bodySemiBold, fontSize: 26, lineHeight: 30, fontVariant: ['tabular-nums'] },
  timerButtons: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  // Room above and below for the shadow and the halo, which the row would cut off otherwise; taken back outside
  chipRow: { flexGrow: 0, marginVertical: -chipRoom },
  chips: { justifyContent: 'center', paddingVertical: chipRoom, paddingStart: spacing.xs, paddingEnd: spacing.xs + spacing.s },
  // The gap between chips is part of each, so it opens and closes with its room
  chipSlot: { flexDirection: 'row' },
  chipBox: { position: 'relative', paddingStart: spacing.s },
  chipHalo: {
    position: 'absolute',
    top: -5,
    bottom: -5,
    left: spacing.s - 5,
    right: -5,
    borderRadius: radius.pill,
    backgroundColor: colors.accentWash,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    height: floating.chipHeight,
    paddingStart: spacing.s,
    paddingEnd: spacing.m,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
    ...shadow.chip,
  },
  chipDoneActive: { backgroundColor: colors.accentHover },
  chipPressed: { transform: [{ scale: 0.96 }] },
  chipDone: { backgroundColor: colors.accent },
  chipLabel: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
});
