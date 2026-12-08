import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text as NativeText, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { colors, floating, fonts, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { haptics } from './haptics';
import { IconButton } from './IconButton';
import { PauseIcon, PlayIcon, StopwatchIcon, XIcon } from './icons';
import { insetFocusRing } from './focusRing';
import { instantPress, interaction } from './interaction';
import { Text } from './Text';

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
 * A time in a step's text that starts a timer ("8–10 minutes"), written into the text: a stopwatch and the time in the
 * accent, underlined. While its timer runs it takes the text color (nothing more to press), and once it is up the
 * accent again without the line. Put it inside a `Text`, whose size it takes. The stopwatch is a view of its own beside
 * the time, directly in that `Text`: Android does not take a view inside a text that is itself inside a text.
 */
export function TimeLink({ label, state, onPress, accessibilityLabel }: { label: string; state: TimeLinkState; onPress: () => void; accessibilityLabel: string }) {
  const color = state === 'running' ? colors.text : colors.accent;
  return (
    <>
      <View style={styles.linkIcon} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        <StopwatchIcon size={18} color={color} />
      </View>
      <NativeText
        accessibilityRole={state === 'idle' ? 'button' : undefined}
        accessibilityLabel={accessibilityLabel}
        onPress={
          state === 'idle'
            ? () => {
                haptics.tap();
                onPress();
              }
            : undefined
        }
        style={[styles.link, { color }, state === 'idle' && styles.underline]}
      >
        {label}
      </NativeText>
    </>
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
 * "Step 1 · 7:42", the one that rings next first. Never stacked: when they don't fit the row scrolls sideways; while
 * they do they are centered. Pressing one brings its step into view.
 */
export function TimerChips({ chips }: { chips: TimerChip[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips} style={styles.chipRow}>
      {chips.map((chip) => (
        <Pressable
          key={chip.key}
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
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  link: { fontFamily: fonts.bodySemiBold },
  underline: { textDecorationLine: 'underline', textDecorationColor: colors.accentWash },
  linkIcon: { width: 22, height: 18, paddingRight: 4, transform: [{ translateY: 2 }] },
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
  chipRow: { flexGrow: 0 },
  chips: { flexGrow: 1, justifyContent: 'center', gap: spacing.s, paddingHorizontal: spacing.xs },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    height: floating.chipHeight,
    paddingStart: spacing.s,
    paddingEnd: spacing.m,
    borderRadius: radius.pill,
    backgroundColor: colors.text,
  },
  chipDoneActive: { backgroundColor: colors.accentHover },
  chipPressed: { transform: [{ scale: 0.96 }] },
  chipDone: { backgroundColor: colors.accent },
  chipLabel: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 20, fontVariant: ['tabular-nums'] },
});
