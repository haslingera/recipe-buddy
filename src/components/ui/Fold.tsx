import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Reanimated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { colors } from '@/theme';

import { useReduceMotion } from './Appear';
import { foldMotion, type FoldArrowProps, type FoldProps } from './foldMotion';
import { CaretDownIcon } from './icons';

export type { FoldProps };

const moving = { duration: foldMotion.time, easing: Easing.bezier(...foldMotion.curve) };

/**
 * The room a row opens onto, for something folded open and shut on purpose (`ListRow expanded`): what is in it stands
 * still and is uncovered from its top. Its height moves on the UI thread (Reanimated), beside whatever the page is
 * rendering; open and settled it is a plain box that grows with what is in it. What is in a closed one stays mounted, but
 * can't be seen, pressed or reached.
 */
export function Fold({ open, children }: FoldProps) {
  const reduce = useReduceMotion();
  const [settled, setSettled] = useState(open);
  if (!open && settled) setSettled(false);
  const height = useSharedValue(0);
  const full = useRef(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const to = open ? full.current : 0;
    if (reduce) {
      height.set(to);
      if (open) scheduleOnRN(setSettled, true);
      return;
    }
    height.set(
      withTiming(to, moving, (finished) => {
        if (finished && open) scheduleOnRN(setSettled, true);
      }),
    );
  }, [open, reduce, height]);

  const room = useAnimatedStyle(() => ({ height: height.value }));
  return (
    <Reanimated.View
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      style={settled ? styles.settled : [styles.room, room]}
    >
      <View
        // Free of the room while it moves, or the layout would squeeze it into the room's height and it would measure too little
        style={settled ? null : styles.free}
        onLayout={(event) => {
          const now = event.nativeEvent.layout.height;
          const before = full.current;
          full.current = now;
          // What it opens onto is often only put in as it opens, and measured a frame later: on from there to its real height
          if (settled || reduce) height.set(open ? now : 0);
          else if (open && now !== before) {
            height.set(
              withTiming(now, moving, (finished) => {
                if (finished) scheduleOnRN(setSettled, true);
              }),
            );
          }
        }}
      >
        {children}
      </View>
    </Reanimated.View>
  );
}

/** A box whose height follows what is in it at the same pace, where that changes while it is looked at (chips that take one more line). */
export function FittingRoom({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const height = useSharedValue(-1);
  const room = useAnimatedStyle(() => (height.value < 0 ? {} : { height: height.value }));
  const [measured, setMeasured] = useState(false);
  return (
    <Reanimated.View style={[styles.room, styles.bleed, room]}>
      <View
        style={measured ? [styles.free, styles.bled] : null}
        onLayout={(event) => {
          const now = event.nativeEvent.layout.height;
          height.set(measured && !reduce ? withTiming(now, moving) : now);
          setMeasured(true);
        }}
      >
        {children}
      </View>
    </Reanimated.View>
  );
}

/** The arrow of a row that opens: down while closed, up while open, turning with its `Fold`. */
export function FoldArrow({ open, active }: FoldArrowProps) {
  const reduce = useReduceMotion();
  const turned = useSharedValue(open ? 180 : 0);
  useEffect(() => {
    turned.set(reduce ? (open ? 180 : 0) : withTiming(open ? 180 : 0, moving));
  }, [open, reduce, turned]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${turned.value}deg` }] }));
  return (
    <Reanimated.View style={turn}>
      <CaretDownIcon size={20} color={active ? colors.text : colors.muted} />
    </Reanimated.View>
  );
}

const bleed = 4;
const styles = StyleSheet.create({
  room: { overflow: 'hidden' },
  settled: { height: 'auto', overflow: 'visible' },
  free: { position: 'absolute', top: 0, left: 0, right: 0 },
  // Room for what sticks out a little at the sides
  bleed: { marginHorizontal: -bleed, paddingHorizontal: bleed },
  bled: { left: bleed, right: bleed },
});
