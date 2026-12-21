import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';

import { colors, motion, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { useFileDrop } from './useFileDrop';
import { DownloadSimpleIcon } from './icons';
import { useHasTouch } from './interaction';
import { Text } from './Text';
import { Animated } from './animated';

type Props = {
  /** The line in the middle where a file can be dropped, e.g. "Drop the file here". */
  dropTitle: string;
  /** The same line where nothing can be dropped (a phone), e.g. "Choose the export file". */
  title: string;
  /** What kind of file it takes, under the title. */
  hint: string;
  buttonLabel: string;
  /** Opens the file picker. */
  onChoose: () => void;
  /** A file was dropped (web only). */
  onDropFile?: (file: File) => void;
  /** Reading the file: the button shows a spinner and nothing more can be dropped. */
  busy?: boolean;
  /** The file could not be used: an accent frame. The message is the `Field`'s. */
  error?: boolean;
  /** Shows the area as if a file were dragged over it (for the component catalog). */
  dragOver?: boolean;
};

/**
 * Where a file is chosen, or on the web dropped: a dashed area with a circle, a line saying what to do and a button to
 * choose one. While a file is over it the frame and the circle turn accent and the circle grows, like the photo field's.
 */
export function FileDrop({ dropTitle, title, hint, buttonLabel, onChoose, onDropFile, busy = false, error = false, dragOver = false }: Props) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const hasTouch = useHasTouch();
  const takesDrops = Platform.OS === 'web' && !hasTouch && onDropFile !== undefined;
  const dragging = useFileDrop(frame, busy || !takesDrops ? undefined : onDropFile) || dragOver;
  const drag = useDragValue(dragging);
  const clamp = (outputRange: number[]) => drag.interpolate({ inputRange: [0, 1], outputRange, extrapolate: 'clamp' });

  return (
    <View ref={frame} style={[styles.frame, error ? styles.error : null]}>
      {/* The same dashes in accent above the frame's own, so its color seems to change */}
      <Animated.View pointerEvents="none" style={[styles.layer, styles.outline, { opacity: drag }]} />
      <Animated.View pointerEvents="none" style={[styles.layer, styles.tint, { opacity: clamp([0, 0.07]) }]} />
      <Animated.View style={[styles.circle, { transform: [{ scale: clamp([1, 1.15]) }] }]}>
        <Animated.View style={[styles.layer, styles.circleFull, { opacity: drag }]} />
        {/* Placed like the fill, after it, so it is drawn above it */}
        <View style={styles.glyph}>
          <DownloadSimpleIcon size={22} color={dragging ? colors.onAccent : colors.accent} />
        </View>
      </Animated.View>
      <View style={styles.texts}>
        <Text variant="bodyStrong" color={dragging ? colors.accent : colors.text} style={styles.center}>
          {takesDrops || dragOver ? dropTitle : title}
        </Text>
        <Text variant="hint" style={styles.center}>
          {hint}
        </Text>
      </View>
      <Button variant="secondary" size="small" label={buttonLabel} onPress={onChoose} busy={busy} style={styles.button} />
    </View>
  );
}

/** 0 to 1 as a file comes over the area, and back. */
function useDragValue(dragging: boolean) {
  const reduce = useReduceMotion();
  const [drag] = useState(() => new Animated.Value(dragging ? 1 : 0));
  useEffect(() => {
    const toValue = dragging ? 1 : 0;
    if (reduce) {
      drag.setValue(toValue);
      return;
    }
    const change = Animated.timing(drag, {
      toValue,
      duration: dragging ? motion.base : motion.back,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: Platform.OS !== 'web',
    });
    change.start();
    return () => change.stop();
  }, [dragging, reduce, drag]);
  return drag;
}

const circleSize = 44;

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    gap: spacing.m,
    paddingVertical: spacing.xl,
    paddingHorizontal: spacing.l,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  error: { borderColor: colors.danger, borderStyle: 'solid' },
  layer: { ...StyleSheet.absoluteFill, borderRadius: radius.small },
  outline: { margin: -1.5, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent },
  tint: { backgroundColor: colors.accent },
  circle: {
    width: circleSize,
    height: circleSize,
    borderRadius: radius.pill,
    backgroundColor: colors.accentWash,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  glyph: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  circleFull: { backgroundColor: colors.accent, borderRadius: radius.pill },
  texts: { gap: spacing.xs, alignItems: 'center' },
  center: { textAlign: 'center' },
  button: { alignSelf: 'center' },
});
