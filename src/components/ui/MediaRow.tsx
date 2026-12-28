import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, motion, photoAspectRatio, radius, spacing } from '@/theme';

import { Breathing } from './Breathing';
import { Divider } from './Divider';
import { CheckMark } from './CheckRow';
import { haptics, withTap } from './haptics';
import { ChefHatIcon } from './icons';
import { hoverGroup, instantPress, interaction } from './interaction';
import { MenuOpenContext } from './Menu';
import { controlMetrics } from './size';
import { fillStyle, SurfaceContext } from './surface';
import { Text } from './Text';
import { useToggleValue } from './useToggleValue';
import { Animated } from './animated';

type Props = {
  title: string;
  description?: string;
  /** A line under the description, in the text's own color: what the row needs of the person (an idea's things to buy). */
  extra?: string;
  /** A small 4:3 picture at the start of the row. Without one a placeholder takes its place, so the titles stay in line. */
  media?: ReactNode;
  /** Small, over the picture's bottom right corner, e.g. a rating (`StarRating` without `onChange`). */
  mediaBadge?: ReactNode;
  /** The title and the note take a second line where they need one, for a few rows that are read rather than scanned (dish ideas). */
  wrap?: boolean;
  /** Without it the row is only shown (a stopped link in the list of sent recipes). */
  onPress?: () => void;
  /** A long press on touch, e.g. to start selecting several rows. */
  onLongPress?: () => void;
  /** Quieter, for something that is over. */
  dimmed?: boolean;
  /** The description in the accent color, for a row that wants something done (a link ready to review). */
  descriptionTone?: 'accent';
  /**
   * A small control at the end of the row, outside its press area, e.g. its "⋯" menu or a button that removes it. The
   * row and the control are one hover, and the control takes the darker fill on top of it.
   */
  trailing?: ReactNode;
  /** With a mouse, the trailing control only shows while the row is hovered or a button in it has keyboard focus. */
  revealTrailing?: boolean;
  /**
   * While several rows are being selected: whether this one is. A tick mark takes the trailing control's place at the
   * end of the row (so nothing moves), and pressing the row ticks it. Leave it out when the list isn't selecting.
   */
  selected?: boolean;
};

const endWidth = controlMetrics('small').height;

/**
 * A row of a list without a frame: a small picture, then a title and a note, each on one line, so every row is
 * as tall as the next (unless they may `wrap`). Its hover fill reaches past the content's edges, so
 * the text stays on them.
 */
export function MediaRow({
  title,
  description,
  extra,
  media,
  mediaBadge,
  wrap = false,
  onPress,
  onLongPress,
  dimmed = false,
  descriptionTone,
  trailing,
  revealTrailing = false,
  selected,
}: Props) {
  const selecting = selected !== undefined;
  const marked = useToggleValue(selecting, motion.base, selecting, true);
  const grouped = Boolean(trailing) || selecting;
  const [pressed, setPressed] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const inner = (
    <>
      <View style={styles.media}>
        {media ?? <ChefHatIcon size={22} color={colors.muted} />}
        {mediaBadge ? <View style={styles.mediaBadge}>{mediaBadge}</View> : null}
      </View>
      <View style={styles.text}>
        <Text variant="bodyStrong" numberOfLines={wrap ? 2 : 1}>
          {title}
        </Text>
        {description ? (
          <View style={[styles.meta, wrap && styles.looser]}>
            <Text variant="hint" numberOfLines={wrap ? 2 : 1} style={styles.description} color={descriptionTone === 'accent' ? colors.accent : undefined}>
              {description}
            </Text>
          </View>
        ) : null}
        {extra ? (
          <Text variant="hint" color={colors.text} numberOfLines={wrap ? 2 : 1}>
            {extra}
          </Text>
        ) : null}
      </View>
    </>
  );

  if (!grouped) {
    return (
      <Pressable
        {...instantPress}
        accessibilityRole={onPress ? 'link' : undefined}
        disabled={!onPress}
        onPress={onPress ? withTap(onPress) : undefined}
        onLongPress={onLongPress ? withSelectTick(onLongPress) : undefined}
        style={(state) => [styles.row, styles.alone, onPress ? fillStyle(interaction(state)) : null, dimmed ? styles.dimmed : null]}
      >
        {inner}
      </Pressable>
    );
  }

  return (
    // The row and its control are one hover, as one shape; a selected row keeps that fill, and so does a row whose menu
    // is open, so it is clear what the menu is for. Pressing fills all of it too, wherever it was pressed.
    <View
      {...hoverGroup.row('pill')}
      style={[styles.group, dimmed ? styles.dimmed : null]}
    >
      {/* The fill is a layer of its own, made with its color: Android loses a view's rounded corners when its background
          color is changed afterwards, and then fills a plain rectangle */}
      {pressed || selected || menuOpen ? (
        <View
          key={pressed ? 'pressed' : 'held'}
          pointerEvents="none"
          style={[styles.fill, pressed ? fillStyle('pressed') : styles.selected]}
        />
      ) : null}
      <Pressable
        {...instantPress}
        accessibilityRole={selecting ? 'checkbox' : onPress ? 'link' : undefined}
        accessibilityState={selecting ? { checked: selected } : undefined}
        aria-checked={selecting ? selected : undefined}
        disabled={!onPress}
        onPress={onPress ? (selecting ? withSelectTick(onPress) : withTap(onPress)) : undefined}
        // Kept while selecting (then a long press ticks like a tap): the finger that started selecting is still down,
        // and once a row has no long press any more, its release counts as a tap, which would untick it at once
        onLongPress={onLongPress ? withSelectTick(selecting && onPress ? onPress : onLongPress) : undefined}
        onPressIn={() => setPressed(true)}
        onPressOut={() => setPressed(false)}
        style={[styles.row, styles.inGroup]}
      >
        {inner}
      </Pressable>
      {/* The control and the mark share one place at the end, so a row looks the same while selecting; then the mark is
          part of the row to press (its own press, hidden from a screen reader, for which the row is the checkbox).
          Otherwise it only holds the control: it takes no presses itself and is neither hidden nor `disabled`, which a
          screen reader would take to be true of the control in it too */}
      <Pressable
        {...instantPress}
        accessible={false}
        importantForAccessibility={selecting ? 'no-hide-descendants' : 'auto'}
        aria-hidden={selecting ? true : undefined}
        tabIndex={-1}
        disabled={selecting && !onPress}
        pointerEvents={selecting ? 'auto' : 'box-none'}
        // Not while the row's menu still fades out: a tap on the menu's backdrop arrives here too, as the menu is in it
        onPress={selecting && onPress && !menuOpen ? withSelectTick(onPress) : undefined}
        onPressIn={selecting && !menuOpen ? () => setPressed(true) : undefined}
        onPressOut={selecting ? () => setPressed(false) : undefined}
        style={styles.end}
      >
        {trailing ? (
          <Animated.View
            pointerEvents={selecting ? 'none' : 'auto'}
            aria-hidden={selecting}
            style={{ opacity: marked.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }}
          >
            {/* Its own view: the crossfade's opacity is set inline and would win over the hover's */}
            <View {...(revealTrailing && !selecting && !menuOpen ? hoverGroup.reveal : {})}>
              <SurfaceContext.Provider value="filled">
                <MenuOpenContext.Provider value={setMenuOpen}>{trailing}</MenuOpenContext.Provider>
              </SurfaceContext.Provider>
            </View>
          </Animated.View>
        ) : null}
        <Animated.View
          pointerEvents="none"
          aria-hidden
          style={[
            styles.mark,
            {
              opacity: marked,
              transform: [{ scale: marked.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
            },
          ]}
        >
          <CheckMark checked={Boolean(selected)} />
        </Animated.View>
      </Pressable>
    </View>
  );
}

/** Rows on their way: grey pictures and lines in a `MediaRow`'s places, breathing softly, with the hairlines and the room of a `RowList`. */
export function MediaRowSkeleton({ rows, label }: { rows: number; /** Read out in their place. */ label: string }) {
  return (
    <View accessible accessibilityLabel={label} accessibilityRole="progressbar">
      {Array.from({ length: rows }, (_, index) => (
        <View key={index}>
          {index ? <Divider tight /> : null}
          <Breathing breath="waiting" style={styles.waitingRow}>
            <View style={[styles.row, styles.alone]}>
              <View style={styles.media} />
              <View style={[styles.text, styles.waiting]}>
                <View style={[styles.bar, { width: barWidths[index % barWidths.length][0] }]} />
                <View style={[styles.bar, styles.noteBar, { width: barWidths[index % barWidths.length][1] }]} />
              </View>
            </View>
          </Breathing>
        </View>
      ))}
    </View>
  );
}
// No two rows alike, as titles are
const barWidths = [['88%', '60%'], ['72%', '44%'], ['80%', '52%']] as const;

/** With the light tick of a selection, not the tap of a button. */
function withSelectTick(action: () => void) {
  return () => {
    haptics.select();
    action();
  };
}

// The same room above, below and before the picture, and the fill's corner is the picture's plus that room, so the
// two curves run side by side
const inset = spacing.s;
// The room between the control at the end and the row's edge, as in a `CheckRow` with a control
const endInset = spacing.xs;

const styles = StyleSheet.create({
  dimmed: { opacity: 0.5 },
  // Two lines of title and one of note read as two things
  looser: { marginTop: 2 },
  // As long as a title is, not as wide as a computer's page
  waiting: { gap: spacing.s, maxWidth: 360 },
  waitingRow: { paddingVertical: spacing.xs },
  bar: { height: 14, borderRadius: 7, backgroundColor: colors.track },
  noteBar: { height: 12, borderRadius: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    padding: inset,
    borderRadius: radius.small + inset,
  },
  alone: { marginHorizontal: -inset },
  inGroup: { flex: 1, minWidth: 0 },
  // Its corners at the start follow the picture, those at the end the control, each with the room around it
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: -inset,
    paddingEnd: endInset,
    borderTopLeftRadius: radius.small + inset,
    borderBottomLeftRadius: radius.small + inset,
    borderTopRightRadius: radius.small + endInset,
    borderBottomRightRadius: radius.small + endInset,
  },
  selected: { backgroundColor: colors.hoverFill },
  fill: {
    ...StyleSheet.absoluteFill,
    borderTopLeftRadius: radius.small + inset,
    borderBottomLeftRadius: radius.small + inset,
    borderTopRightRadius: radius.small + endInset,
    borderBottomRightRadius: radius.small + endInset,
  },
  end: { width: endWidth, height: endWidth, alignItems: 'center', justifyContent: 'center' },
  mark: { position: 'absolute' },
  text: { flex: 1, minWidth: 0 },
  // A little closer to the title than their line heights leave it, so the two read as one block
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.s, marginTop: -1 },
  description: { flexShrink: 1 },
  mediaBadge: { position: 'absolute', right: 3, bottom: 3 },
  media: {
    width: 64,
    aspectRatio: photoAspectRatio,
    borderRadius: radius.small,
    overflow: 'hidden',
    backgroundColor: colors.track,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
