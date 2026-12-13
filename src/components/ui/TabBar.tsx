import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, controlHeight, floating, fonts, motion, pagePadding, pageWidth, radius, shadow, spacing } from '@/theme';

import { ActionButton, shows } from './FloatingAction';
import {
  useFloatingAddState,
  useRowToast,
  useFloatingAside,
  useSheetIsUp,
  setFloatingCondensing,
  useFloatingCondensed,
  useFloatingLayout,
  useFloatingStill,
  useFloatingDockRoom,
  setFloatingBarWidth,
  useKeyboardShown,
  type BarAction,
  type FloatingActionSpec,
} from './floating';
import { haptics } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { MeasureText } from './MeasureText';
import { Scrim } from './Scrim';
import { fillStyle } from './surface';
import { Text } from './Text';
import { Toast } from './Toast';
import { TooltipBubble } from './TooltipBubble';
import { useToggleValue } from './useToggleValue';
import { Animated } from './animated';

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
  /**
   * Floating only: scrolling a page down condenses the bar and the page's add button, scrolling back up expands them
   * (`trackFloatingScroll`). Off by default: they stay as they are while one scrolls.
   */
  condenseOnScroll?: boolean;
  /** Floating only: whether the current page has the bar. Without, the bar and its add button slide down and fade out. */
  visible?: boolean;
  /**
   * While several things are selected on the page: what can be done with them, in place of the tabs (and the add
   * button steps aside). The bar stays where it is, so only what is in it changes.
   */
  actions?: BarAction[] | null;
  /**
   * Floating only: a row above the bar, and on a phone above the page's add button too, that moves with the bar (the
   * timers' chips). Pages leave room for it at their end (`setFloatingChips`).
   */
  above?: ReactNode;
};

const icon = 23;
const badgeSize = 18;
// How far the bar and its gradient sink when a page has none
const sink = 96;

/**
 * The app's tab bar: a rounded bar floating over the bottom of the page, the page scrolling on behind it, with a
 * translucent gradient in the page's color behind it so content fades out before it reaches the bar. From 640px it is only as wide
 * as its tabs and centered in the window, with the page's add button at the top of the page, each tab a label beside its icon. On a phone it spans the window `pagePadding` in from its edges, each
 * tab an icon above its label, with the add button above it on the right. The selected tab sits in a beige pill, a step
 * darker than a hovered one.
 *
 * While the page scrolls down, the bar and the add button condense (quickly, `motion.dock`): the tabs get lower, their
 * labels fold away (from 640px the selected tab keeps its own, so you still see where you are; the others show their
 * name in a tooltip on hover) and the add button folds to its plus (on a phone keeping its height). Scrolling up, the top of a page or another tab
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
  condenseOnScroll = false,
  visible: onPage = true,
  actions,
  above,
}: Props) {
  // A sheet up from the bottom takes its place: it slides away as the sheet rises and back as it sinks
  const sheetUp = useSheetIsUp();
  const layout = useFloatingLayout();
  // The keyboard or a docked `Composer` takes its place: it goes at once, and comes back the way it does after a sheet
  const aside = useFloatingAside() && placement === 'floating';
  const visible = onPage && !sheetUp && !aside;
  // A toast takes the add button's row on a phone; the button slides out for it and comes back after. Every toast on a
  // phone is as wide as the bar
  const rowToast = useRowToast();
  const toasting = rowToast !== null && rowToast.kind === 'action' && (forceCompact ?? layout.compact);
  // What the toast last said, kept while it sinks away
  const [keptToast, setKeptToast] = useState(rowToast);
  if (rowToast && rowToast !== keptToast) setKeptToast(rowToast);
  const add = useFloatingAddState();
  // A line docked above the bar (search, the grocery line): what sits above the bar goes above it
  const dockRoom = useFloatingDockRoom();
  // On a phone a toast that doesn't take the add button's place pushes what sits above the bar (timer chips) up by its
  // own height, so a running timer stays in view
  const [toastHeight, setToastHeight] = useState(60);
  // On a page without layout motion everything here jumps
  const still = useFloatingStill();
  const pushUp = useToggleValue(rowToast !== null && rowToast.kind !== 'action' && (forceCompact ?? layout.compact), motion.base, undefined, false, still);
  const scrolled = useFloatingCondensed();
  const compact = forceCompact ?? layout.compact;
  const placed = placement === 'floating';
  // The actions keep their labels: there is no other way to tell them apart
  const condensed = !actions && (forceCondensed ?? (placed ? scrolled : false));
  useEffect(() => {
    if (placed) setFloatingCondensing(condenseOnScroll);
  }, [placed, condenseOnScroll]);

  const folded = useToggleValue(condensed);
  const shown = useToggleValue(visible, motion.base, visible, true, still);
  // For the on-screen keyboard it goes at once (it would otherwise ride up on it as it fades); for a panel docked at the
  // bottom without one it slides away like for a sheet. It stays mounted, so coming back is only a slide and fade, not
  // a new bar built while the keyboard goes down
  const keyboardUp = useKeyboardShown();
  const instantAside = aside && keyboardUp;
  useEffect(() => {
    if (instantAside) shown.setValue(0);
  }, [instantAside, shown]);
  const [labelWidths, setLabelWidths] = useState<Record<string, number>>({});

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
  const gone = instantAside || (!visible && slidAway);

  const tabHeight = compact ? floating.tabHeight : floating.tabHeightWide;
  const height = folded.interpolate({
    inputRange: [0, 1],
    outputRange: [tabHeight, floating.tabHeightCondensed],
  });

  const bar = actions ? (
    <View
      accessibilityRole="toolbar"
      style={[styles.bar, compact ? styles.barCompact : styles.barWide, !placed && compact && styles.stretch]}
    >
      {actions.map((action) => (
        <ActionItem key={action.key} action={action} compact={compact} />
      ))}
    </View>
  ) : (
    <View
      accessibilityRole="tablist"
      style={[styles.bar, compact ? styles.barCompact : styles.barWide, !placed && compact && styles.stretch]}
      // From 640px its labels decide its width, which a line docked above it takes (`DockedLine`)
      onLayout={placed && !compact ? (event) => setFloatingBarWidth(event.nativeEvent.layout.width) : undefined}
    >
      {tabs.map((tab) => {
        const on = tab.key === selected;
        const TabIcon = tab.icon;
        const color = on ? colors.accent : colors.muted;
        const width = labelWidths[tab.key];
        // From 640px the selected tab keeps its label while condensed; on a phone every label folds away
        const labelFold = compact || !on ? folded : null;
        const labelStyle = compact ? styles.labelCompact : styles.labelWide;
        return (
          <Animated.View key={tab.key} style={[{ height }, compact && styles.tabBox]}>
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
              // React Native Web ignores accessibilityState, so the web says which tab is shown through aria-selected
              aria-selected={on}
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
      {compact && add.spec ? (
        <AddSlot spec={add.spec} present={add.present && !actions && !toasting} condensed={add.condensed} instant={add.instant} />
      ) : null}
      {above ? (
        <Animated.View
          pointerEvents="box-none"
          style={[
            styles.aboveRow,
            {
              bottom:
                compact && add.spec && add.present
                  ? Animated.add(addRowBottom(folded), controlHeight + floating.gap + dockRoom)
                  : Animated.add(addRowBottom(folded), pushUp.interpolate({ inputRange: [0, 1], outputRange: [dockRoom, dockRoom + toastHeight + floating.toastGap] })),
            },
          ]}
        >
          {above}
        </Animated.View>
      ) : null}
      {keptToast ? (
        // `floating.toastGap` above the bar
        <Animated.View
          pointerEvents="box-none"
          onLayout={(event) => setToastHeight(event.nativeEvent.layout.height)}
          style={[styles.toastRow, { bottom: Animated.add(addRowBottom(folded), floating.toastGap - floating.gap + dockRoom) }]}
        >
          <Toast
            visible={rowToast !== null}
            title={keptToast.title}
            text={keptToast.text}
            action={keptToast.action}
            inBar={!compact ? 'above' : keptToast.kind === 'action' ? 'replace' : 'row'}
          />
        </Animated.View>
      ) : null}
    </>
  );

  // The fade ends where the bar does: from the window's bottom edge to the bar's top, condensing with it
  const barFrame = floating.barPadding * 2 + StyleSheet.hairlineWidth * 2 + layout.bottom;
  const scrimHeight = tabHeight + barFrame;
  const scrimCondensedHeight = floating.tabHeightCondensed + barFrame;
  return (
    <>
      {/* The height runs in JS and the fade natively, which one animated view can't do on iOS and Android: two nested */}
      <Animated.View
        pointerEvents="none"
        style={[
          styles.scrim,
          {
            height: folded.interpolate({
              inputRange: [0, 1],
              outputRange: [scrimHeight, scrimCondensedHeight],
            }),
          },
          gone && styles.hidden,
        ]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: shown }]}>
          <Scrim id="floatingScrim" />
        </Animated.View>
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

/** One of the selection's actions, shaped like a tab: an icon over its label on a phone, beside it from 640px. */
function ActionItem({ action, compact }: { action: BarAction; compact: boolean }) {
  const ActionIcon = action.icon;
  const color = action.destructive ? colors.accent : colors.text;
  return (
    <View style={[{ height: compact ? floating.tabHeight : floating.tabHeightWide }, compact && styles.tabBox]}>
      <Pressable
        {...instantPress}
        accessibilityRole="button"
        accessibilityLabel={action.label}
        accessibilityState={{ disabled: Boolean(action.disabled) }}
        disabled={action.disabled}
        onPress={() => {
          haptics.select();
          action.onPress();
        }}
        style={(state) => [styles.tab, fillStyle(interaction(state)), action.disabled && styles.disabled]}
      >
        <View style={compact ? styles.tabContentCompact : [styles.tabContentWide, styles.actionWide]}>
          <ActionIcon size={icon} color={color} />
          <Text
            style={[compact ? styles.labelCompact : [styles.labelWide, styles.labelStart]]}
            color={color}
            numberOfLines={1}
          >
            {action.label}
          </Text>
        </View>
      </Pressable>
    </View>
  );
}

/**
 * The page's add button above the bar on a phone, right-aligned, and its way in and out: it comes in from the right edge
 * and leaves that way (a page without one, Settings), so it never passes behind the bar. Sliding out also fades it.
 */
/** Where the add button's row starts above the bar's bottom edge: as high as the bar is tall, which it is less while condensed. */
function addRowBottom(folded: Animated.Value) {
  return folded.interpolate({
    inputRange: [0, 1],
    outputRange: [floating.tabHeight, floating.tabHeightCondensed].map(
      (height) => height + floating.barPadding * 2 + StyleSheet.hairlineWidth * 2 + floating.gap,
    ),
  });
}

function AddSlot({
  spec,
  present,
  condensed,
  instant,
}: {
  spec: FloatingActionSpec;
  present: boolean;
  condensed: boolean;
  instant: boolean;
}) {
  const here = useToggleValue(present, motion.base, present, true);
  // The bar was away and comes back on a page without the button: it is simply not there, it doesn't fly out
  useEffect(() => {
    if (instant) here.setValue(present ? 1 : 0);
  }, [instant, present, here]);
  const folded = useToggleValue(condensed);
  const [width, setWidth] = useState(140);
  const slide = [{ translateX: here.interpolate({ inputRange: [0, 1], outputRange: [width + 24, 0] }) }];
  const opacity = here.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] });
  const bottom = addRowBottom(folded);
  // `bottom` runs in JS and the slide and fade natively: one animated view can't have both, so the slide is nested
  return (
    <Animated.View
      pointerEvents={present ? 'box-none' : 'none'}
      aria-hidden={!present}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.addAbove, { bottom }]}
    >
      <Animated.View style={{ opacity, transform: slide }}>
        <ActionButton fullSize condensed={condensed} label={spec.label} onPress={spec.onPress} icon={spec.icon} />
      </Animated.View>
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
  barLayer: { zIndex: 2, flexShrink: 1 },
  barLayerCompact: { flex: 1 },
  // Reaches up to the window's top and holds the bar at its bottom: Android leaves what sticks out of a view out of the
  // accessibility tree (and so out of TalkBack and the flow tests), and the add button, the row above and the toast sit
  // above the bar
  dock: { position: 'absolute', top: 0, justifyContent: 'flex-end' },
  // From 640px: a column as wide as the page's content, with the bar centered in it
  dockWide: { left: 0, right: 0, alignItems: 'center' },
  rowWide: {
    width: '100%',
    maxWidth: pageWidth,
    paddingHorizontal: pagePadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: floating.gap,
  },
  rowCompact: { flexDirection: 'row', alignItems: 'center' },
  addAbove: { position: 'absolute', right: 0, zIndex: 1 },
  // The row above the bar, as wide as it on a phone and as the page's content from 640px
  aboveRow: { position: 'absolute', left: 0, right: 0, zIndex: 2 },
  // A toast in the add button's row, as wide as the bar
  toastRow: { position: 'absolute', left: 0, right: 0, zIndex: 3 },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  hidden: { display: 'none' },
  tabBox: { flex: 1 },
  disabled: { opacity: 0.4 },
  actionWide: { paddingHorizontal: spacing.l },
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
