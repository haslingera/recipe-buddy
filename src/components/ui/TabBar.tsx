import { memo, useEffect, useState, type ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, controlHeight, floating, fonts, motion, pagePadding, pageWidth, radius, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { overWindow } from './browserBar';
import { DockBand } from './DockBand';
import { DockOutline } from './DockOutline';
import { ActionButton } from './FloatingAction';
import {
  useFloatingAddState,
  useRowToast,
  useFloatingAside,
  setTabsHiding,
  showTabs,
  useScreenReader,
  windowShrinksForKeyboard,
  useFloatingChipsShown,
  useFloatingLayout,
  useFloatingStill,
  useFloatingDockRoom,
  useKeyboardShown,
  type BarAction,
  type FloatingActionSpec,
} from './floating';
import { haptics } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction, type Interaction } from './interaction';
import { fillsFor, fillStyle } from './surface';
import { Text } from './Text';
import { Toast } from './Toast';
import { TooltipBubble } from './TooltipBubble';
import { TabsAwayView } from './TabsAwayView';
import { useToggleValue } from './useToggleValue';
import { useWindowWidth } from './useCompact';
import { Animated } from './animated';

export type Tab = {
  key: string;
  label: string;
  icon: Icon;
  /** The same icon filled, shown while the tab is selected (`…FilledIcon`). Without, the line icon stays. */
  selectedIcon?: Icon;
  /** A small count on the icon, e.g. what is left on the grocery list. Nothing is shown for 0. */
  badge?: number;
};

type Props = {
  tabs: Tab[];
  /** The tab whose page is shown, or null when none is. */
  selected: string | null;
  /** Which page is shown (any key that changes with it): opening another moves nothing either, like changing tab. */
  page?: string;
  /** Pressing a tab, also the one already selected (its page then goes back to its start). */
  onSelect: (key: string) => void;
  /** Where it sits. The app floats it at the bottom of the window; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
  /** The phone's look wherever it is shown, as in the catalog: the selection's actions span the row, each icon above its label. */
  compact?: boolean;
  /**
   * Floating only: the tabs sink away while a page scrolls down and are back once it scrolls up a little, or
   * is at its top (`trackFloatingScroll`). What floats over them drops into their place, and the band behind it with it; with nothing there the band goes with the tabs.
   * They stay while the bar holds a selection's actions, and with a screen reader on.
   */
  hideOnScroll?: boolean;
  /** Floating only: whether the current page has the bar. Without, the bar and its add button slide down out of the window. */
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
// The count on a tab's icon: where it sits from the icon's corner, and the gap cut out of the icon around it
const badgeSize = 16;
const badgeTop = -7;
const badgeStart = icon - 8;
const badgeGap = 2;
// The band's view: tall enough for what can float over the tabs, moved down to where its edge should be
const bandHeight = 480;
// From the dock's bottom edge (the tabs') to the bottom of what floats over them
const rowBottom = floating.barHeight + floating.gap;
// How far over the dock's bottom edge it reaches with the add button and the chips over the tabs, and the band's fade on top
const dockReach = rowBottom + controlHeight + floating.toastGap + floating.chipHeight + floating.fade;

/**
 * The app's tab bar: a flat row of icon tabs centered at the bottom of the window, on a solid band in the page's
 * color with a short fade on top (`DockBand`), where the page scrolling on behind fades out. Each tab is only its icon (its name is its accessible name, and from 640px a tooltip on hover or
 * keyboard focus); the selected one is filled (`selectedIcon`) in eucalyptus on a soft eucalyptus pill. Changing tab
 * moves nothing: the icon is filled and the pill is there at once.
 *
 * What floats over the tabs sits `floating.gap` above them, the band reaching up behind it: a page's docked line
 * (`DockedLine`), on a phone a cookbook's add button across the row, the timers' chips, a toast. A page without a bar
 * (adding a recipe) has them slide down out of the window, never fading. A page without an add button (Settings) has the button slide out
 * of sight off the right edge. With `hideOnScroll` the tabs step away while a page scrolls down. It steps aside while the on-screen keyboard is up, or a `Composer` is docked at the bottom.
 */
export function TabBar({
  tabs,
  selected,
  page,
  onSelect,
  placement = 'floating',
  compact: forceCompact,
  hideOnScroll = false,
  visible: onPage = true,
  actions,
  above,
}: Props) {
  const layout = useFloatingLayout();
  // The keyboard or a docked `Composer` takes its place: it goes at once, and slides back
  const aside = useFloatingAside() && placement === 'floating';
  const visible = onPage && !aside;
  // A toast takes the add button's row on a phone; the button slides out for it and comes back after. Every toast on a
  // phone is as wide as the row
  const rowToast = useRowToast();
  const toasting = rowToast !== null && rowToast.kind === 'action' && (forceCompact ?? layout.compact);
  // What the toast last said, kept while it sinks away
  const [keptToast, setKeptToast] = useState(rowToast);
  if (rowToast && rowToast !== keptToast) setKeptToast(rowToast);
  const add = useFloatingAddState();
  // A line docked above the bar (search, the grocery line): what sits above the bar goes above it
  const dockRoom = useFloatingDockRoom();
  const chipsShown = useFloatingChipsShown();
  // On a phone a toast that doesn't take the add button's place pushes what sits above the bar (timer chips) up by its
  // own height, so a running timer stays in view
  const [toastHeight, setToastHeight] = useState(60);
  // On a page without layout motion everything here jumps
  const still = useFloatingStill();
  const pushUp = useToggleValue(rowToast !== null && rowToast.kind !== 'action' && (forceCompact ?? layout.compact), motion.base, undefined, false, still);
  const compact = forceCompact ?? layout.compact;
  const placed = placement === 'floating';
  // Changing tab or page moves nothing: for a moment after it the band takes its new height at once rather than gliding
  // or fading in (the new page's line or button arrive with it, a frame later)
  const shownPage = `${selected}/${page ?? ''}`;
  const [lastTab, setLastTab] = useState(shownPage);
  const [switching, setSwitching] = useState(false);
  if (shownPage !== lastTab) {
    setLastTab(shownPage);
    setSwitching(true);
  }
  useEffect(() => {
    if (!switching) return;
    const timer = setTimeout(() => setSwitching(false), motion.base + 150);
    return () => clearTimeout(timer);
  }, [switching, lastTab]);

  const shown = useToggleValue(visible, motion.base, visible, true, still);
  // For the on-screen keyboard it goes at once (it would otherwise ride up on it as it fades); for a panel docked at the
  // bottom without one it slides away. It stays mounted, so coming back is only a slide, not
  // a new bar built while the keyboard goes down
  const keyboardUp = useKeyboardShown();
  const instantAside = aside && keyboardUp;
  useEffect(() => {
    if (instantAside) shown.setValue(0);
  }, [instantAside, shown]);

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

  // Stepping away while a page scrolls down. Not while it is aside: the line above it is on the keyboard then, and the
  // tabs are back once that closes. Another tab or page has them there at once
  const screenReader = useScreenReader();
  const reduceMotion = useReduceMotion();
  const mayHide = hideOnScroll && !actions && !aside && !screenReader;
  const jumps = reduceMotion || switching;
  useEffect(() => {
    // A browser that shrinks its window for the keyboard puts the line on it in one jump: the tabs' place goes with it
    if (placed) setTabsHiding({ on: mayHide, still: jumps || (instantAside && windowShrinksForKeyboard()) });
  }, [placed, mayHide, jumps, instantAside]);

  // How far up the band goes: to the top edge of what floats above the tabs (the add button, the timers' chips), so no row
  // shows beside or between them. A docked line brings its own, also behind the chips above it (`DockedLine`): the bar's is drawn
  // over the page and would cover it, so it leaves its own out meanwhile
  const addShown = compact && Boolean(add.spec) && add.present && !actions && !toasting;
  const overRow = addShown ? controlHeight + floating.toastGap : dockRoom;
  // A toast that doesn't take the add button's place pushes the chips up by its own height
  const toastPush = rowToast !== null && rowToast.kind !== 'action' && compact ? toastHeight + floating.toastGap : 0;
  const highest = Math.max(addShown ? rowBottom + controlHeight : 0, chipsShown && !dockRoom ? rowBottom + overRow + toastPush + floating.chipHeight : 0);
  // As the tabs step away it drops with what floats over them. With nothing there it goes with the tabs: a drop alone left
  // its fade over the page at the window's bottom
  const bandMove = highest > 0 ? 'drop' : 'sink';
  // Nothing fades, so the tabs go all the way out, over the safe area too, and with their band its fade as well
  const further = layout.bottom - floating.bottom + (highest > 0 || dockRoom > 0 ? 0 : floating.fade);
  // Its fade starts there (`DockBand`): right at the tabs' own top when nothing floats over them. The add button alone has
  // no fade, but the page's color along its outline (`DockOutline`)
  const top = Math.min(bandHeight, layout.bottom + Math.max(floating.barHeight, highest));
  const reach = useGlide(top, still || switching);
  const ownBand = useToggleValue(dockRoom === 0, motion.base, dockRoom === 0, false, still || switching);

  // The tabs are `tabGap` apart, closer where the window is too narrow for that: never closer to its edges than to each other
  const windowWidth = useWindowWidth();
  const gap = tabGapFor(windowWidth, tabs.length);

  const bar = actions ? (
    <View accessibilityRole="toolbar" style={[styles.bar, compact && styles.actionsCompact]}>
      {actions.map((action) => (
        <ActionItem key={action.key} action={action} compact={compact} />
      ))}
    </View>
  ) : (
    <View accessibilityRole="tablist" style={[styles.bar, { gap }]}>
      {tabs.map((tab) => (
        <TabItem key={tab.key} tab={tab} on={tab.key === selected} tooltip={!compact} onSelect={onSelect} />
      ))}
    </View>
  );
  if (!placed) return bar;

  const barLayer = (
    <TabsAwayView moves="sink" further={further} style={[styles.barLayer, compact && actions && styles.barLayerStretch]}>
      {bar}
    </TabsAwayView>
  );

  // A page without the bar: it all slides out of the window as one piece, the band with it. Always as far, whatever floats
  // over the tabs, so nothing jumps when that changes on the way
  const leaving = shown.interpolate({ inputRange: [0, 1], outputRange: [layout.bottom + dockReach, 0] });

  return (
    <>
      {/* The band: moved down so its edge is at `reach` (natively), and slid out with the bar (natively too). As the tabs step
          away it drops with what floats over them, or sinks out of the window with them when nothing does (`bandMove`) */}
      <TabsAwayView moves={bandMove} further={further} pointerEvents="none" style={styles.bandPlace}>
        <Animated.View
          pointerEvents="none"
          style={[
            styles.band,
            { transform: [{ translateY: reach.interpolate({ inputRange: [0, bandHeight], outputRange: [bandHeight, 0] }) }, { translateY: leaving }] },
            gone && styles.hidden,
          ]}
        >
          {/* Its fade in a view of its own, not on the native driver: beside the moves on one view, iOS left the band unseen
              once a docked line had gone (selecting recipes) */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: ownBand }]}>
            {addShown && !chipsShown ? <DockOutline left={layout.left} right={layout.right} /> : <DockBand />}
          </Animated.View>
        </Animated.View>
      </TabsAwayView>
      <Animated.View
        pointerEvents={visible ? 'box-none' : 'none'}
        style={[
          styles.dock,
          { bottom: layout.bottom },
          compact ? { left: layout.left, right: layout.right } : styles.dockWide,
          { transform: [{ translateY: leaving }] },
          gone && styles.hidden,
        ]}
      >
        <View style={compact ? styles.rowCompact : styles.rowWide} pointerEvents="box-none">
          {barLayer}
        </View>
        {/* What floats over the tabs drops into their place as they step away. As tall as the dock, so it all stays inside its
              parent, for TalkBack */}
        <TabsAwayView moves="drop" pointerEvents="box-none" style={styles.overTabs}>
          <View pointerEvents="box-none" style={styles.overTabsColumn}>
            {compact && add.spec ? (
              <AddSlot spec={add.spec} present={add.present && !actions && !toasting} instant={add.instant} />
            ) : null}
            {above ? (
              <Animated.View
                pointerEvents="box-none"
                style={[
                  styles.aboveRow,
                  {
                    bottom: addShown
                      ? rowBottom + controlHeight + floating.toastGap
                      : pushUp.interpolate({ inputRange: [0, 1], outputRange: [rowBottom + dockRoom, rowBottom + dockRoom + toastHeight + floating.toastGap] }),
                  },
                ]}
              >
                {above}
              </Animated.View>
            ) : null}
            {keptToast ? (
              // Where the add button is, or over the docked line
              <Animated.View
                pointerEvents="box-none"
                onLayout={(event) => setToastHeight(event.nativeEvent.layout.height)}
                style={[styles.toastRow, { bottom: rowBottom + dockRoom }]}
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
          </View>
        </TabsAwayView>
      </Animated.View>
    </>
  );
}

/**
 * A number that glides to each new value over a room's time (`motion.base`), on the native driver: how far up the band
 * behind the bar goes, so it follows what comes and goes over the tabs instead of jumping. Jumps when `still` and
 * with reduced motion.
 */
function useGlide(to: number, still: boolean) {
  const reduce = useReduceMotion() || still;
  const [value] = useState(() => new Animated.Value(to));
  useEffect(() => {
    if (reduce) {
      value.setValue(to);
      return;
    }
    const glide = Animated.timing(value, { toValue: to, duration: motion.base, useNativeDriver: Platform.OS !== 'web' });
    glide.start();
    return () => glide.stop();
  }, [to, reduce, value]);
  return value;
}

/** The color a tab's icon sits on, solid: the page's, the fill while hovered or pressed, or the selected tab's pill. */
function behindIcon(on: boolean, state: Interaction) {
  if (on) return state ? colors.accentWashActiveSolid : colors.accentWashSolid;
  return state ? fillsFor('page')[state] : colors.background;
}

/** One tab: its icon in a pill-shaped press area, filled and in eucalyptus on a soft eucalyptus pill while selected. */
const TabItem = memo(function TabItem({ tab, on, tooltip, onSelect }: { tab: Tab; on: boolean; tooltip: boolean; onSelect: (key: string) => void }) {
  const TabIcon = on ? (tab.selectedIcon ?? tab.icon) : tab.icon;
  const color = on ? colors.accent : colors.muted;
  // The name shows under the pointer and with the keyboard's focus, not with the focus a click leaves (so it goes as the
  // pointer leaves a clicked tab)
  const [keyFocus, setKeyFocus] = useState(false);
  return (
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
      onFocus={(event) => {
        setKeyFocus(Platform.OS === 'web' && Boolean((event.target as unknown as Element).matches?.(':focus-visible')));
        // Reached with the keyboard while they are away: they are back
        showTabs();
      }}
      onBlur={() => setKeyFocus(false)}
      style={(state) => {
        const current = interaction(state);
        // Hovering or pressing another tab is the kit's grey; the selected one's pill (its own view behind the icon) turns
        // a step darker (pressing it goes back to the tab's start)
        return [styles.tab, !on && current && fillStyle(current)];
      }}
    >
      {(state) => (
        <>
          {on ? (
            <View pointerEvents="none" style={[styles.pill, interaction(state) ? styles.tabOnActive : styles.tabOn]} />
          ) : null}
          {/* A count hangs off the icon's corner, with a gap cut out of the icon around it */}
          <View>
            <TabIcon size={icon} color={color} />
            {tab.badge ? (
              <>
                <View pointerEvents="none" style={styles.badgeCut}>
                  <View style={[styles.badgeGap, { backgroundColor: behindIcon(on, interaction(state)) }]} />
                </View>
                <View style={styles.badge}>
                  <Text style={styles.badgeText} color={colors.text}>
                    {tab.badge > 99 ? '99+' : String(tab.badge)}
                  </Text>
                </View>
              </>
            ) : null}
          </View>
          {tooltip && ((state as { hovered?: boolean }).hovered || keyFocus) ? <TooltipBubble label={tab.label} /> : null}
        </>
      )}
    </Pressable>
  );
});

/** One of the selection's actions, shaped like a tab: an icon over its label on a phone, beside it from 640px. */
function ActionItem({ action, compact }: { action: BarAction; compact: boolean }) {
  const ActionIcon = action.icon;
  const color = action.destructive ? colors.danger : colors.text;
  return (
    <View style={[{ height: floating.barHeight }, compact && styles.tabBox]}>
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
        style={(state) => [styles.action, fillStyle(interaction(state)), action.disabled && styles.disabled]}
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
 * The page's add button above the bar on a phone (a cookbook's, or Recipes and Cookbooks while empty), across the row and
 * floating. It doesn't move by itself: it is there or not (a page without one, a toast in its row, the keyboard up).
 */
function AddSlot({
  spec,
  present,
  instant,
}: {
  spec: FloatingActionSpec;
  present: boolean;
  instant: boolean;
}) {
  // It doesn't move: it is there or not, as a page comes, a toast takes its row or the keyboard comes up
  const here = useToggleValue(present, motion.base, present, true, true);
  // The bar was away and comes back on a page without the button: it is simply not there
  useEffect(() => {
    if (instant) here.setValue(present ? 1 : 0);
  }, [instant, present, here]);
  const [width, setWidth] = useState(320);
  const slide = [{ translateX: here.interpolate({ inputRange: [0, 1], outputRange: [width + 24, 0] }) }];
  const opacity = here.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] });
  return (
    <View
      pointerEvents={present ? 'box-none' : 'none'}
      aria-hidden={!present}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.addAbove, { bottom: rowBottom }]}
    >
      <Animated.View style={[{ opacity, transform: slide }, styles.addAcross]}>
        <ActionButton fullSize label={spec.label} onPress={spec.onPress} icon={spec.icon} />
      </Animated.View>
    </View>
  );
}

/**
 * How far apart `count` tabs are in a window `width` wide: `floating.tabGap`, or less where that doesn't fit with at least
 * as much room at either end as between them.
 */
function tabGapFor(width: number, count: number): number {
  const room = (width - count * floating.tabWidth) / (count + 1);
  return Math.max(0, Math.min(floating.tabGap, Math.floor(room)));
}

const styles = StyleSheet.create({
  // The tabs: a flat row, centered, no paper of its own
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: floating.tabGap },
  // The selection's actions on a phone span the row, each as wide as the others
  actionsCompact: { alignSelf: 'stretch', gap: 0 },
  // The bar is over the add button, which slides under it
  barLayer: { zIndex: 2, flexShrink: 1 },
  barLayerStretch: { flex: 1 },
  // Reaches up to the window's top and holds the bar at its bottom: Android leaves what sticks out of a view out of the
  // accessibility tree (and so out of TalkBack and the flow tests), and the add button, the row above and the toast sit
  // above the bar. In a browser it is only as tall as the bar (`overWindow`)
  dock: { top: 0, ...overWindow, justifyContent: 'flex-end' },
  // From 640px: a column as wide as the page's content, with the bar centered in it
  dockWide: { left: 0, right: 0, alignItems: 'center' },
  rowWide: {
    width: '100%',
    maxWidth: pageWidth,
    paddingHorizontal: pagePadding,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCompact: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  overTabs: { ...StyleSheet.absoluteFill, zIndex: 3, alignItems: 'center' },
  // As wide as the row of tabs from 640px, centered like it. A column of its own: a browser takes `alignSelf` on the
  // layer itself as centering it in height too, which put the chips in the middle of the page
  overTabsColumn: { flex: 1, width: '100%', maxWidth: pageWidth },
  addAbove: { position: 'absolute', left: 0, right: 0, zIndex: 1 },
  addAcross: { alignSelf: 'stretch' },
  // The row above the bar, as wide as the page's edges on a phone and as the page's content from 640px
  aboveRow: { position: 'absolute', left: 0, right: 0, zIndex: 2 },
  // A toast in the add button's row, as wide as it
  toastRow: { position: 'absolute', left: 0, right: 0, zIndex: 3 },
  bandPlace: { ...StyleSheet.absoluteFill, ...overWindow },
  band: { position: 'absolute', left: 0, right: 0, bottom: 0, height: bandHeight },
  hidden: { display: 'none' },
  tab: { width: floating.tabWidth, height: floating.barHeight, alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  pill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: radius.pill },
  tabOn: { backgroundColor: colors.accentWash },
  tabOnActive: { backgroundColor: colors.accentWashActive },
  tabBox: { flex: 1 },
  disabled: { opacity: 0.4 },
  action: { flex: 1, justifyContent: 'center', borderRadius: radius.pill },
  actionWide: { paddingHorizontal: spacing.l },
  tabContentCompact: { alignItems: 'center', justifyContent: 'center', gap: 1 },
  tabContentWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  labelStart: { marginLeft: spacing.s },
  labelCompact: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 11,
    lineHeight: 14,
  },
  labelWide: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 19 },
  badge: {
    position: 'absolute',
    top: badgeTop,
    start: badgeStart,
    minWidth: badgeSize,
    height: badgeSize,
    borderRadius: badgeSize / 2,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mustard,
  },
  // Without Android's font padding, so the number sits in the middle
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 10, lineHeight: 12, includeFontPadding: false },
  // The gap is only drawn over the icon: beside it, it would stick out of the selected tab's pill around a "99+"
  badgeCut: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  // Longer than the icon, so its far end is always cut off and it needn't know how wide the count is
  badgeGap: {
    position: 'absolute',
    top: badgeTop - badgeGap,
    start: badgeStart - badgeGap,
    width: icon * 2,
    height: badgeSize + badgeGap * 2,
    borderRadius: badgeSize / 2 + badgeGap,
  },
});
