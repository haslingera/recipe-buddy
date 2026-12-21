import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Easing, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, photoBannerHeight, radius, spacing, textStyles } from '@/theme';

import { useReduceMotion } from './Appear';
import { useImageDrop } from './useFileDrop';
import { withTap } from './haptics';
import { IconButton } from './IconButton';
import { DownloadSimpleIcon, ImageSquareIcon, PencilSimpleIcon, XIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { Keycap } from './Keycap';
import { Photo } from './Photo';
import { fillStyle } from './surface';
import { Text } from './Text';
import { Animated } from './animated';

type Props = {
  /** The photo (a file or web address, or a bundled image), or null for none yet. */
  source: string | number | null;
  /** What the photo shows, for screen readers. */
  photoLabel: string;
  /** Accessible name of the empty area, which shows only an icon, e.g. "Add a photo". */
  addLabel: string;
  changeLabel: string;
  removeLabel: string;
  /** Shown while an image file is dragged over the field, e.g. "Drop the photo here". */
  dropLabel: string;
  /** Tapping the empty area, or the pencil on a photo: choose where the photo comes from. */
  onPick: () => void;
  onRemove: () => void;
  /** An image file was dropped on the field (web only). Without it, the field takes no drops. */
  onDropFile?: (file: File) => void;
  /** Shows the field as if a file were dragged over it (for the component catalog). */
  dragOver?: boolean;
  /** Stretches to the height of its parent (which then needs a height of its own) instead of being a low banner. */
  fill?: boolean;
  /** Tapping the photo itself (not its buttons) opens it larger (`PhotoViewer`). */
  onView?: () => void;
  /** With `onView`: what tapping the photo does, for screen readers. */
  viewHint?: string;
  /**
   * A line under the empty field's circle saying what else it takes, e.g. "Drop or paste a photo", followed by the
   * `shortcut` keycap. Only where there is a real keyboard; the line steps aside while a file is dragged over.
   */
  pasteHint?: string;
  /** The keycap after `pasteHint`, e.g. "⌘V". */
  shortcut?: string;
};

/**
 * The cover photo in a form: a dashed area to tap while empty, the photo with change and remove buttons once set (and,
 * with `onView`, the photo itself opens larger). It is a low full-width banner, or with `fill` as tall as its parent; either way the photo is cropped to fit it. On the web an
 * image file can be dropped on it, empty or not.
 */
export function PhotoField({
  source,
  photoLabel,
  addLabel,
  changeLabel,
  removeLabel,
  dropLabel,
  onPick,
  onRemove,
  onDropFile,
  dragOver = false,
  fill = false,
  onView,
  viewHint,
  pasteHint,
  shortcut,
}: Props) {
  const frame = useRef<ComponentRef<typeof View>>(null);
  const dragging = useImageDrop(frame, onDropFile) || dragOver;
  const { drag, spring, bob } = useDragAnimation(dragging);
  const empty = source === null;

  return (
    <View ref={frame} style={fill ? styles.fill : styles.banner}>
      {source === null ? (
        <Pressable
          {...instantPress}
          accessibilityRole="button"
          accessibilityLabel={addLabel}
          onPress={withTap(onPick)}
          style={(state) => [styles.empty, fillStyle(interaction(state))]}
        />
      ) : (
        <View style={styles.filled}>
          {/* Comes a little closer while a new file hovers over it */}
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ scale: drag.interpolate(range(1, 1.06)) }] }]}>
            <Photo fill source={source} label={photoLabel} onPress={onView} pressHint={viewHint} />
          </Animated.View>
          <View style={styles.actions}>
            <IconButton floating icon={PencilSimpleIcon} label={changeLabel} onPress={onPick} />
            <IconButton floating icon={XIcon} label={removeLabel} onPress={onRemove} />
          </View>
        </View>
      )}
      <DropStage empty={empty} dragging={dragging} drag={drag} spring={spring} bob={bob} label={dropLabel} hint={pasteHint} shortcut={shortcut} />
    </View>
  );
}

const range = (from: number, to: number) => ({ inputRange: [0, 1], outputRange: [from, to] });

/**
 * The values behind the drag-over state: `drag` goes evenly from 0 to 1 (colors, fading, sliding), `spring` gets there
 * with a little overshoot (what moves and grows), and `bob` swings while a file is held over the field.
 */
function useDragAnimation(dragging: boolean) {
  const reduce = useReduceMotion();
  const [drag] = useState(() => new Animated.Value(dragging ? 1 : 0));
  const [spring] = useState(() => new Animated.Value(dragging ? 1 : 0));
  const [bob] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const native = Platform.OS !== 'web';
    const toValue = dragging ? 1 : 0;
    if (reduce) {
      drag.setValue(toValue);
      spring.setValue(toValue);
      return;
    }
    const change = Animated.parallel([
      Animated.timing(drag, { toValue, duration: motion.base, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      Animated.spring(spring, { toValue, stiffness: 320, damping: dragging ? 18 : 30, mass: 1, useNativeDriver: native }),
    ]);
    change.start();
    if (!dragging) return () => change.stop();

    const swing = (to: number) =>
      Animated.timing(bob, { toValue: to, duration: motion.slow, easing: Easing.inOut(Easing.sin), useNativeDriver: native });
    const loop = Animated.loop(Animated.sequence([swing(1), swing(0)]));
    loop.start();
    return () => {
      change.stop();
      loop.stop();
      bob.setValue(0);
    };
  }, [dragging, reduce, drag, spring, bob]);

  return { drag, spring, bob };
}

type StageProps = {
  empty: boolean;
  dragging: boolean;
  drag: Animated.Value;
  spring: Animated.Value;
  bob: Animated.Value;
  label: string;
  hint?: string;
  shortcut?: string;
};

/**
 * Everything that changes while a file is over the field, drawn above it and letting taps and drops through. There is
 * only ever one circle: on an empty field it is the add button's, which lifts, grows and turns accent, its picture
 * sliding out as an arrow slides in, while the label rises into the room below. Over a photo the same circle comes in
 * on a veil that softens the picture.
 */
function DropStage({ empty, dragging, drag, spring, bob, label, hint, shortcut }: StageProps) {
  const clamp = (inputRange: number[], outputRange: number[]) => drag.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });
  // With a hint line, the circle and the line are centred together: the circle sits half the line's room higher, and
  // goes back to the middle while a file is over the field, where the drop label takes the room below it
  const withHint = empty && hint !== undefined;
  const shift = withHint ? clamp([0, 1], [-hintShift, 0]) : 0;

  return (
    <View pointerEvents="none" style={styles.stage}>
      {empty ? null : <Animated.View style={[styles.layer, styles.veil, { opacity: clamp([0, 1], [0, 0.93]) }]} />}
      <Animated.View style={[styles.layer, styles.tint, { opacity: clamp([0, 1], [0, 0.07]) }]} />
      {/* The same dashes as the empty frame's, in accent, so its color seems to change */}
      <Animated.View style={[styles.layer, styles.outline, { opacity: drag }]} />

      <Animated.View
        style={{
          // Over a photo there is no circle until a file arrives
          opacity: empty ? 1 : clamp([0, 0.5], [0, 1]),
          transform: [
            { translateY: withHint ? Animated.add(spring.interpolate(range(0, -lift)), shift) : spring.interpolate(range(0, -lift)) },
            { scale: spring.interpolate(range(empty ? 1 : 0.6, grown)) },
          ],
        }}
      >
        <View style={styles.circle}>
          <Animated.View style={[styles.layer, styles.circleFull, { opacity: drag }]} />
          {/* The two icons pass each other: the circle clips them, and one is gone before the other is there */}
          {empty ? (
            <Animated.View style={[styles.glyph, { opacity: clamp([0, 0.4], [1, 0]), transform: [{ translateY: clamp([0, 0.5], [0, circleSize]) }] }]}>
              <ImageSquareIcon size={22} color={colors.accent} />
            </Animated.View>
          ) : null}
          <Animated.View style={[styles.glyph, { opacity: clamp([0.35, 0.7], [0, 1]), transform: [{ translateY: clamp([0.3, 1], [-circleSize, 0]) }] }]}>
            <Animated.View style={{ transform: [{ translateY: bob.interpolate(range(-1.5, 2)) }] }}>
              <DownloadSimpleIcon size={22} color={colors.onAccent} />
            </Animated.View>
          </Animated.View>
        </View>
      </Animated.View>

      {withHint ? (
        <Animated.View aria-hidden={dragging} style={[styles.hint, { opacity: clamp([0, 0.3], [1, 0]), transform: [{ translateY: shift }] }]}>
          <Text variant="hint">{hint}</Text>
          {shortcut ? <Keycap label={shortcut} /> : null}
        </Animated.View>
      ) : null}

      <Animated.View
        aria-hidden={!dragging}
        style={[styles.dropLabel, { opacity: clamp([0.35, 1], [0, 1]), transform: [{ translateY: spring.interpolate(range(10, 0)) }] }]}
      >
        <Text variant="bodyStrong" color={colors.accent}>
          {label}
        </Text>
      </Animated.View>
    </View>
  );
}

const circleSize = 44;
// While a file is over the field the circle grows by this much and rises by `lift`, making room for the label
const grown = 1.15;
const lift = 14;
// Half of the hint line's room (its line of text and the gap above it), which the circle moves up to make
const hintShift = (textStyles.hint.lineHeight + spacing.m) / 2;

const styles = StyleSheet.create({
  banner: { width: '100%', height: photoBannerHeight },
  // Never lower than the banner, so the buttons on a photo always fit
  fill: { flex: 1, minHeight: photoBannerHeight },
  empty: {
    flex: 1,
    borderRadius: radius.small,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    // The page's own colour inside the dashes, as the photo import's Add a page tile
    backgroundColor: 'transparent',
  },
  filled: { flex: 1, borderRadius: radius.small, overflow: 'hidden', borderWidth: 1.5, borderColor: colors.border },
  actions: { position: 'absolute', right: spacing.m, bottom: spacing.m, flexDirection: 'row', gap: spacing.s },
  stage: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  layer: { ...StyleSheet.absoluteFill, borderRadius: radius.small },
  veil: { backgroundColor: colors.surface },
  tint: { backgroundColor: colors.accent },
  outline: { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent },
  circle: {
    width: circleSize,
    height: circleSize,
    borderRadius: radius.pill,
    backgroundColor: colors.accentWash,
    overflow: 'hidden',
  },
  circleFull: { backgroundColor: colors.accent, borderRadius: radius.pill },
  glyph: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
  // Under the circle, a gap below it
  hint: {
    position: 'absolute',
    left: spacing.m,
    right: spacing.m,
    top: '50%',
    marginTop: circleSize / 2 + spacing.m,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
  },
  // Under the lifted, grown circle
  dropLabel: { position: 'absolute', left: spacing.m, right: spacing.m, top: '50%', marginTop: (circleSize * grown) / 2 - lift + spacing.s, alignItems: 'center' },
});
