import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { colors, floating, fonts, motion, pagePadding, pageWidth, radius, shadow, spacing } from '@/theme';

import { ActionButton, shows } from './FloatingAction';
import {
  useFloatingAddState,
  useFloatingAside,
  useFloatingCondensed,
  useFloatingLayout,
  type FloatingActionSpec,
} from './floating';
import { haptics } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { MeasureText } from './MeasureText';
import { fillStyle } from './surface';
import { Text } from './Text';
import { TooltipBubble } from './TooltipBubble';
import { useReduceMotion } from './Appear';
import { useToggleValue } from './useToggleValue';

export type Tab = {
  key: string;
  label: string;
  icon: Icon;
  /** A small count on the icon, e.g. what is left on the grocery list. Nothing is shown for 0. */
  badge?: number;
};

type Props = {
  tabs: Tab[];
  /** The tab whose page is shown, or null when none is. */
  selected: string | null;
  /** Pressing a tab, also the one already selected (its page then goes back to its start). */
  onSelect: (key: string) => void;
  /** Where it sits. The app floats it at the bottom of the window; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
  /** The phone's look (icon above its label) wherever it is shown, as in the catalog. */
  compact?: boolean;
  /** Condensed, as while the page scrolls down, wherever it is shown, as in the catalog. Floating, the page's scrolling decides. */
  condensed?: boolean;
  /** Floating only: whether the current page has the bar. Without, the bar and its add button slide down and fade out. */
  visible?: boolean;
};

const icon = 23;
const badgeSize = 18;
// How far the bar and its gradient sink when a page has none
const sink = 96;

/**
 * The app's tab bar: a rounded bar floating over the bottom of the page, the page scrolling on behind it, with a
 * gradient in the page's color behind it so content fades out before it reaches the bar. From 640px it is only as wide
 * as its tabs, starts on the content's left edge (the same side padding as the page) with the page's add button right
 * beside it, each tab a label beside its icon. On a phone it spans the window `floating.side` in from its edges, each
 * tab an icon above its label, with the add button above it on the right. The selected tab sits in a beige pill, a step
 * darker than a hovered one.
 *
 * While the page scrolls down, the bar and the add button condense (quickly, `motion.dock`): the tabs get lower, their
 * labels fold away (from 640px the selected tab keeps its own, so you still see where you are; the others show their
 * name in a tooltip on hover) and the add button becomes a round plus. Scrolling up, the top of a page or another tab
 * expands them again. A page without a bar (adding a recipe) has them slide down and fade out. A page without an add
 * button (Settings) has the button slide out of sight: into the bar from 640px, off the right edge on a phone.
 * It steps aside while the on-screen keyboard is up, or a `Composer` is docked at the bottom.
 */
export function TabBar({
  tabs,
  selected,
  onSelect,
  placement = 'floating',
  compact: forceCompact,
  condensed: forceCondensed,
  visible = true,
}: Props) {
  const layout = useFloatingLayout();
  const aside = useFloatingAside();
  const add = useFloatingAddState();
  const scrolled = useFloatingCondensed();
  const compact = forceCompact ?? layout.compact;
  const placed = placement === 'floating';
  const condensed = forceCondensed ?? (placed ? scrolled : false);

  const folded = useToggleValue(condensed);
  const shown = useToggleValue(visible, motion.base, visible, true);
  const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});
  const pill = useSelectedPill(selected);

  // Once it has slid away, nothing of it may be reached any more (keyboard, screen reader)
  const [slidAway, setSlidAway] = useState(!visible);
  useEffect(() => {
    if (visible) return;
    const timer = setTimeout(() => setSlidAway(true), motion.base + 40);
    return () => {
      clearTimeout(timer);
      setSlidAway(false);
    };
  }, [visible]);
  const gone = !visible && slidAway;

  if (placed && aside) return null;

  const tabHeight = compact ? floating.tabHeight : floating.tabHeightWide;
  const height = folded.interpolate({
    inputRange: [0, 1],
    outputRange: [tabHeight, floating.tabHeightCondensed],
  });

  const bar = (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, compact ? styles.barCompact : styles.barWide, !placed && compact && styles.stretch]}
    >
      <Animated.View
        pointerEvents="none"
        style={[styles.pill, { left: pill.x, top: pill.y, width: pill.width, height: pill.height, opacity: pill.opacity }]}
      />
      {tabs.map((tab) => {
        const on = tab.key === selected;
        const TabIcon = tab.icon;
        const color = on ? colors.accent : colors.muted;
        const width = labelWidths[tab.key];
        // From 640px the selected tab keeps its label while condensed; on a phone every label folds away
        const labelFold = compact || !on ? folded : null;
        const labelStyle = compact ? styles.labelCompact : styles.labelWide;
        return (
          <Animated.View
            key={tab.key}
            style={[{ height }, compact && styles.tabBox]}
            onLayout={(event) => pill.onTabLayout(tab.key, event.nativeEvent.layout)}
          >
            <MeasureText
              text={tab.label}
              style={labelStyle}
              onWidth={(next) => setLabelWidths((all) => (all[tab.key] === next ? all : { ...all, [tab.key]: next }))}
            />
            <Pressable
              {...instantPress}
              accessibilityRole="tab"
              accessibilityLabel={tab.badge ? `${tab.label}, ${tab.badge}` : tab.label}
              accessibilityState={{ selected: on }}
              onPress={() => {
                haptics.select();
                onSelect(tab.key);
              }}
              style={(state) => {
                const current = interaction(state);
                return [
                  styles.tab,
                  // The selected tab's pill is a step darker than a hover, so hovering another tab never looks like
                  // choosing it; hovering or pressing the pill darkens it one step more
                  current && !on && fillStyle(current),
                  on && {
                    backgroundColor: current ? colors.track : colors.pressedFill,
                  },
                ];
              }}
            >
              {(state) => (
                <>
                  <Animated.View
                    style={[
                      compact ? styles.tabContentCompact : styles.tabContentWide,
                      !compact && {
                        paddingHorizontal: folded.interpolate({
                          inputRange: [0, 1],
                          outputRange: [spacing.l, on ? spacing.l : 12],
                        }),
                      },
                    ]}
                  >
                    {/* A count hangs off the icon's corner; beside a label it makes room for itself */}
                    <View style={!compact && tab.badge ? { marginRight: tab.badge > 9 ? 16 : 8 } : null}>
                      <TabIcon size={icon} color={color} />
                      {tab.badge ? (
                        <View style={styles.badge}>
                          <Text style={styles.badgeText} color={colors.text}>
                            {tab.badge > 99 ? '99+' : String(tab.badge)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                    <Animated.View
                      style={[
                        styles.labelBox,
                        compact
                          ? {
                              height: labelFold
                                ? labelFold.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [15, 0],
                                  })
                                : 15,
                            }
                          : width === undefined
                            ? null
                            : {
                                width: labelFold
                                  ? labelFold.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [width + spacing.s, 0],
                                    })
                                  : width + spacing.s,
                              },
                        labelFold && {
                          opacity: labelFold.interpolate({
                            inputRange: [0, 0.6, 1],
                            outputRange: [1, 0.2, 0],
                          }),
                        },
                      ]}
                    >
                      <Text
                        style={[labelStyle, compact ? null : [styles.labelStart, width === undefined ? null : { width }]]}
                        color={color}
                        numberOfLines={1}
                      >
                        {tab.label}
                      </Text>
                    </Animated.View>
                  </Animated.View>
                  {condensed && !compact && !on && shows(state) ? <TooltipBubble label={tab.label} /> : null}
                </>
              )}
            </Pressable>
          </Animated.View>
        );
      })}
    </View>
  );
  if (!placed) return bar;

  const content = (
    <>
      <View style={[styles.barLayer, compact && styles.barLayerCompact]}>{bar}</View>
      {compact && add.spec ? <AddSlot spec={add.spec} present={add.present} condensed={add.condensed} /> : null}
    </>
  );

  const scrimHeight = (compact ? floating.scrimCompact : floating.scrim) + layout.bottom;
  const scrimCondensedHeight = (compact ? floating.scrimCompactCondensed : floating.scrimCondensed) + layout.bottom;
  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.scrim,
          {
            height: folded.interpolate({
              inputRange: [0, 1],
              outputRange: [scrimHeight, scrimCondensedHeight],
            }),
            opacity: shown,
          },
          gone && styles.hidden,
        ]}
      >
        <Svg width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="floatingScrim" x1="0" y1="1" x2="0" y2="0">
              <Stop offset="0" stopColor={colors.background} stopOpacity={1} />
              <Stop offset="0.48" stopColor={colors.background} stopOpacity={1} />
              <Stop offset="0.62" stopColor={colors.background} stopOpacity={0.82} />
              <Stop offset="1" stopColor={colors.background} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#floatingScrim)" />
        </Svg>
      </Animated.View>
      <Animated.View
        pointerEvents={visible ? 'box-none' : 'none'}
        style={[
          styles.dock,
          { bottom: layout.bottom },
          compact ? { left: layout.left, right: layout.right } : styles.dockWide,
          {
            opacity: shown,
            transform: [
              {
                translateY: shown.interpolate({
                  inputRange: [0, 1],
                  outputRange: [sink, 0],
                }),
              },
            ],
          },
          gone && styles.hidden,
        ]}
      >
        {compact ? (
          <View style={styles.rowCompact} pointerEvents="box-none">
            {content}
          </View>
        ) : (
          <View style={styles.rowWide} pointerEvents="box-none">
            {content}
          </View>
        )}
      </Animated.View>
    </>
  );
}

type TabLayout = { x: number; y: number; width: number; height: number };

/**
 * The beige pill behind the selected tab, which slides to the next tab when another is chosen and otherwise follows its
 * tab while that moves (the bar condensing).
 */
function useSelectedPill(selected: string | null) {
  const reduce = useReduceMotion();
  const [values] = useState(() => ({
    x: new Animated.Value(0),
    y: new Animated.Value(0),
    width: new Animated.Value(0),
    height: new Animated.Value(0),
    opacity: new Animated.Value(0),
  }));
  const layouts = useRef<Record<string, TabLayout>>({});
  const current = useRef<string | null>(selected);
  const placed = useRef(false);

  const place = (key: string, slide: boolean) => {
    const layout = layouts.current[key];
    if (!layout) return;
    values.y.setValue(layout.y);
    values.height.setValue(layout.height);
    values.opacity.setValue(1);
    if (!slide || reduce) {
      values.x.setValue(layout.x);
      values.width.setValue(layout.width);
      return;
    }
    Animated.parallel([
      Animated.timing(values.x, {
        toValue: layout.x,
        duration: motion.base,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.timing(values.width, {
        toValue: layout.width,
        duration: motion.base,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: false,
      }),
    ]).start();
  };

  useEffect(() => {
    current.current = selected;
    if (!selected || !layouts.current[selected]) {
      values.opacity.setValue(0);
      placed.current = false;
      return;
    }
    place(selected, placed.current);
    placed.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected]);

  return {
    ...values,
    onTabLayout: (key: string, layout: TabLayout) => {
      layouts.current[key] = layout;
      // Its own tab moved or changed size (labels folding away): the pill goes with it, without sliding
      if (key === current.current && (placed.current || !reduce)) {
        place(key, false);
        placed.current = true;
      }
    },
  };
}

/**
 * The page's add button above the bar on a phone, right-aligned, and its way in and out: it comes in from the right edge
 * and leaves that way (a page without one, Settings), so it never passes behind the bar. Sliding out also fades it.
 */
function AddSlot({ spec, present, condensed }: { spec: FloatingActionSpec; present: boolean; condensed: boolean }) {
  const here = useToggleValue(present, motion.base, present, true);
  const folded = useToggleValue(condensed);
  const [width, setWidth] = useState(140);
  const slide = [{ translateX: here.interpolate({ inputRange: [0, 1], outputRange: [width + 24, 0] }) }];
  const opacity = here.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] });
  // Above the bar by as much as it is tall, as the button was before it left
  const bottom = folded.interpolate({
    inputRange: [0, 1],
    outputRange: [floating.tabHeight, floating.tabHeightCondensed].map(
      (height) => height + floating.barPadding * 2 + StyleSheet.hairlineWidth * 2 + floating.gap,
    ),
  });
  return (
    <Animated.View
      pointerEvents={present ? 'box-none' : 'none'}
      aria-hidden={!present}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.addAbove, { bottom, opacity, transform: slide }]}
    >
      <ActionButton label={spec.label} onPress={spec.onPress} icon={spec.icon} condensed={condensed} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: floating.barPadding,
    ...shadow.floatingBar,
  },
  barCompact: { paddingHorizontal: 6 },
  barWide: { paddingHorizontal: 6, gap: 2 },
  stretch: { alignSelf: 'stretch' },
  // The bar is over the add button, which slides under it
  pill: { position: 'absolute', borderRadius: radius.pill, backgroundColor: colors.pressedFill },
  barLayer: { zIndex: 2, flexShrink: 1 },
  barLayerCompact: { flex: 1 },
  dock: { position: 'absolute' },
  // From 640px: a column as wide as the page's content, so the bar starts on its left edge
  dockWide: { left: 0, right: 0, alignItems: 'center' },
  rowWide: {
    width: '100%',
    maxWidth: pageWidth,
    paddingHorizontal: pagePadding,
    flexDirection: 'row',
    alignItems: 'center',
    gap: floating.gap,
  },
  rowCompact: { flexDirection: 'row', alignItems: 'center' },
  addAbove: { position: 'absolute', right: 0, zIndex: 1 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  hidden: { display: 'none' },
  tabBox: { flex: 1 },
  tab: { flex: 1, justifyContent: 'center', borderRadius: radius.pill },
  tabContentCompact: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  tabContentWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelBox: { overflow: 'hidden', justifyContent: 'center' },
  labelStart: { marginLeft: spacing.s },
  labelCompact: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
  labelWide: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 19 },
  badge: {
    position: 'absolute',
    top: -5,
    start: icon - 6,
    minWidth: badgeSize,
    height: badgeSize,
    borderRadius: badgeSize / 2,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mustard,
  },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11, lineHeight: 13 },
});
