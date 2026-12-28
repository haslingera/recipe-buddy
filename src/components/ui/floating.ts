import { useFocusEffect, useNavigation } from 'expo-router';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, AppState, Easing, Platform } from 'react-native';
import { KeyboardController, KeyboardEvents } from './keyboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { atEnd, followPace, followScroll, scrollPause, type Pace, type TabsScroll } from '@/lib/tabsAway';
import { controlHeight, floating, motion, pagePadding, pageSide, radius } from '@/theme';

import { Animated } from './animated';
import { useHasTouch } from './interaction';
import { recheckScreenKeyboard, useScreenKeyboardUp } from './keyboardKind';
import { tieTabsToEnd, untieTabs } from './tabsAtEnd';
import type { Icon } from './icons';
import { useCompact, useWindowWidth } from './useCompact';

// Android's bar with three buttons is taller than any gesture bar's safe area, and fills all of it
const buttonsFrom = 40;

/** How far up from the window's bottom the system's own bar reaches: the gesture bar's line, or all of a bar with buttons. */
function systemBar(inset: number) {
  if (inset >= buttonsFrom) return inset;
  return Math.min(inset, Platform.OS === 'ios' ? floating.gestureBarIOS : floating.gestureBar);
}

/**
 * From the tabs' bottom edge up to the bottom of what is docked over them: the tabs, the room to the sheet's end, and the
 * room inside the sheet.
 */
export const dockRise = floating.barHeight + floating.gap + floating.inset;

/**
 * Where the tab bar sits, for the window as it is: centered at the bottom. On a phone what floats above it (the add
 * button, a docked line, the toasts) spans the window `pagePadding` in from its edges (on the page's own edges, so it
 * lines up with the page's rows and title); from 640px the add button sits at the top of the page.
 */
export function useFloatingLayout() {
  const compact = useCompact();
  const width = useWindowWidth();
  const chips = useSyncExternalStore(subscribeChips, () => chipsShown, () => false);
  const insets = useSafeAreaInsets();
  const bottom = floating.bottom + systemBar(insets.bottom);
  const barHeight = floating.barHeight;
  return {
    compact,
    /** From the window's bottom edge to the bar's. */
    bottom,
    barHeight,
    /** Room between the window's sides and what floats above the bar on a phone: the page's own edges. */
    left: compact ? pagePadding + insets.left : 0,
    right: compact ? pagePadding + insets.right : 0,
    /**
     * Room a page's scroll view leaves free at its end, so its last block stops as far above the sheet's end as it is
     * from the sheet's sides (`pageSide`), or as far above what is docked there: the add button on a phone (`action`),
     * the timers' chips. Under a docked line (`docked`) it reaches up to the line, and its page adds the line's own room.
     */
    room: (kind: FloatingKind | 'docked' = 'bar') => {
      const add = compact && kind === 'action' ? controlHeight : 0;
      const chipsRoom = chips ? floating.chipHeight + (kind === 'docked' ? floating.lineGap : add ? floating.toastGap : 0) : 0;
      if (kind === 'docked') return bottom + dockRise + chipsRoom;
      return bottom + (add || chips ? dockRise : floating.barHeight + floating.gap) + add + chipsRoom + pageSide(width);
    },
  };
}

// Whether timer chips sit above the bar (`TabBar above`), which pages leave room for at their end too
let chipsShown = false;
const chipListeners = new Set<() => void>();

function subscribeChips(listener: () => void) {
  chipListeners.add(listener);
  return () => chipListeners.delete(listener);
}

export function setFloatingChips(shown: boolean) {
  if (chipsShown === shown) return;
  chipsShown = shown;
  chipListeners.forEach((listener) => listener());
}

/** Whether timer chips sit above the bar now (the band behind the bar reaches up behind them). */
export function useFloatingChipsShown(): boolean {
  return useSyncExternalStore(subscribeChips, () => chipsShown, () => false);
}

// The tabs step away, at every width, while a page scrolls down (`TabBar hideOnScroll`, spec mock
// docs/mocks/tabs-hide-on-scroll.html). One value for all that moves (the tabs, what floats over them, a page's docked
// line, the bands behind them), set from the scroll itself, so nothing renders while one scrolls and it all moves as one piece
let tabsScroll: TabsScroll = { away: false, turn: null };
// Whether the bar may step away now, and whether it jumps instead of gliding
let hiding = false;
let hidingStill = false;
// Kept away by a knob, for the screen atlas
let heldAway = false;
/** Starts and lands gently: at 250ms with a sudden start it looked rushed (the owner). */
export const tabsAwayCurve = [0.4, 0, 0.2, 1] as const;
const tabsAway = new Animated.Value(0);
let tabsAwayTarget = 0;

// On the web `WebStyles` moves them, by these two marks on the document (`TabsAwayView`)
function markTabs(away: boolean, still: boolean) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  // Still first, so a jump is never begun as a glide
  root.toggleAttribute('data-tabs-still', still);
  root.toggleAttribute('data-tabs-away', away);
}

/** `arrived`: they are all the way in with the page's end, so there is nothing left to glide. */
function moveTabs(arrived = false) {
  const still = hidingStill || arrived;
  const next = heldAway || (hiding && tabsScroll.away) ? 1 : 0;
  if (Platform.OS === 'web') {
    if (next === 0 && tabsAwayTarget === 1) untieTabs(() => markTabs(false, still));
    else markTabs(next === 1, still);
    tabsAwayTarget = next;
    return;
  }
  if (next === tabsAwayTarget) {
    // Asked to be still while on its way: it is there
    if (still) tabsAway.setValue(next);
    return;
  }
  tabsAwayTarget = next;
  if (still) {
    tabsAway.stopAnimation();
    tabsAway.setValue(next);
    return;
  }
  Animated.timing(tabsAway, { toValue: next, duration: motion.slow, easing: Easing.bezier(...tabsAwayCurve), useNativeDriver: true }).start();
}

/** What the tab bar allows: whether it may step away while a page scrolls (`on`), and whether it jumps (`still`). */
export function setTabsHiding({ on, still }: { on: boolean; still: boolean }) {
  hiding = on;
  hidingStill = still;
  // Not allowed any more (a selection, the keyboard): back, and it stays until the page is scrolled down again
  if (!on) tabsScroll = { away: false, turn: null };
  moveTabs();
}

// iOS and Android: how much the page in front has left to scroll, on the native side, for `tabsAwayMove`
let pageLeft: Animated.AnimatedInterpolation<number> | null = null;
const pageLeftListeners = new Set<() => void>();

/** The page in front hands over how much it has left to scroll (`Screen`). Gives back what takes it away again. */
export function setFloatingPageLeft(left: Animated.AnimatedInterpolation<number>) {
  pageLeft = left;
  pageLeftListeners.forEach((listener) => listener());
  return () => {
    // The next page may have handed over its own already
    if (pageLeft !== left) return;
    pageLeft = null;
    pageLeftListeners.forEach((listener) => listener());
  };
}

export function useFloatingPageLeft() {
  return useSyncExternalStore(
    (listener) => {
      pageLeftListeners.add(listener);
      return () => pageLeftListeners.delete(listener);
    },
    () => pageLeft,
    () => null,
  );
}

/**
 * A page has scrolled to `offset` of at most `end`: the tabs follow (`followScroll`). `scroller` is its scroll view.
 * Only `useCollapsingTitle` calls it.
 */
export function trackFloatingScroll(offset: number, end: number, scroller: unknown) {
  if (!hiding) return;
  const now = Date.now();
  // A long glide takes as long as it takes: it lasts until the scroll has been quiet for a moment
  // (at most `longestGlide`, so a person who scrolls on right after it isn't taken for it)
  if (now < glidingUntil) glidingUntil = Math.min(Math.max(glidingUntil, now + 120), glideStarted + longestGlide);
  lastScroll = { ...followPace(lastScroll.scroller === scroller ? lastScroll : null, offset, now), scroller };
  const wasAway = tabsScroll.away;
  tabsScroll = followScroll(tabsScroll, offset, end, now < settlingUntil || now < glidingUntil, lastScroll.speed);
  const left = Math.max(0, end - offset);
  // In a browser what is away is tied to the page's end as that comes near
  if (tabsAwayTarget === 1) tieTabsToEnd(scroller, left);
  moveTabs(wasAway && left <= atEnd && (Platform.OS === 'web' || pageLeft !== null));
  // A mouse wheel without smooth scrolling jumps once per notch. A single jump has no speed, so it counts as a flick,
  // which the tabs wait for to slow down (`timeAway`): with no other after it, it is over, and they may go
  if (notchTimer) clearTimeout(notchTimer);
  notchTimer = null;
  if (lastScroll.speed !== Infinity || !scrolledWithMouse()) return;
  if (now < settlingUntil || now < glidingUntil) return;
  notchTimer = setTimeout(() => {
    notchTimer = null;
    if (!hiding || tabsScroll.turn === null) return;
    tabsScroll = followScroll(tabsScroll, offset, end);
    moveTabs();
  }, scrollPause);
}

let notchTimer: ReturnType<typeof setTimeout> | null = null;

/** A browser on a computer: only there does a page jump by notches. */
function scrolledWithMouse() {
  return Platform.OS === 'web' && typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
}

// How fast the page is scrolled, from its scroll events
let lastScroll: Pace & { scroller?: unknown } = { offset: 0, time: 0, began: 0, down: false, kept: 0, speed: Infinity };

// Until then the scroll is the page moving by itself, not the person
let settlingUntil = 0;
let glidingUntil = 0;
let glideStarted = 0;
const longestGlide = 1200;

/**
 * A page's content changed size (and `scrollable` says whether it can scroll at all now): what the scroll position
 * does for a moment after is not the person scrolling. A page that doesn't scroll has nothing to make room for.
 */
export function floatingContentResized(scrollable: boolean) {
  settlingUntil = Date.now() + 300;
  if (!scrollable) showTabs();
}

/** The page is about to scroll somewhere by itself (to a step, to its top), or jumps there: the tabs stay as they are meanwhile. */
export function floatingPageGlides(animated: boolean) {
  glideStarted = Date.now();
  glidingUntil = glideStarted + (animated ? 600 : 100);
}

/** The tabs are back: another page or tab is in front, or the keyboard's focus has come to them. */
export function showTabs() {
  tabsScroll = { away: false, turn: null };
  moveTabs();
}

/** While `on`, the tabs are away whatever the scroll (a screen's `tabs` knob, for the screen atlas). */
export function useTabsHeldAway(on: boolean) {
  useEffect(() => {
    if (!on) return;
    heldAway = true;
    moveTabs();
    return () => {
      heldAway = false;
      moveTabs();
    };
  }, [on]);
}

// How far the tabs, the sheet's end and what is docked in it move: until what is docked is as far from the window's bottom
// as it was from the sheet's end. The same for all, so the room between them stays as it is most of the way
export const tabsAwayDrop = dockRise;
/** The tabs and the sheet's end go on by this and what they sit higher over a gesture bar, so its round corners are out of the window too. */
export const tabsAwayFurther = radius.sheet + 2;
/** The part of the way after which they do, where the curve is slow and they are nearly out. */
const furtherFrom = 0.6;
/** How far they are at `part` of the way (0 to 1). */
export const tabsAwayAt = (part: number, further: number) => part * tabsAwayDrop + further * (Math.max(0, part - furtherFrom) / (1 - furtherFrom)) ** 2;
/**
 * iOS and Android: how far a `TabsAwayView` has moved as the tabs step away (the web's: `tabsAwayCss`). They never fade,
 * so the tabs and the sheet's end go `further` than what is docked: out of the window, corners and all. In step with it
 * for most of the way, and further only towards its end (`tabsAwayAt`): going faster all the way they lagged behind on
 * the way back.
 *
 * Over the page's last pixels (`left`, what it has left to scroll) they are part of its end: away they are never further
 * down than that, so they come up from under the window with the page, as far as it scrolls, and nothing plays by itself.
 */
export function tabsAwayMove(further: number, left: Animated.AnimatedInterpolation<number> | null) {
  const at = [0, 0.6, 0.7, 0.8, 0.9, 1];
  const away = tabsAway.interpolate({
    inputRange: at,
    outputRange: at.map((part) => tabsAwayAt(part, further)),
  });
  if (!left) return away;
  return Animated.multiply(away, left.interpolate({ inputRange: [0, tabsAwayDrop + further], outputRange: [0, 1], extrapolate: 'clamp' }));
}

/** `tabsAwayCurve` at `time` (0 to 1). */
function curveAt(time: number) {
  const [x1, y1, x2, y2] = tabsAwayCurve;
  const bezier = (a: number, b: number, s: number) => 3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
  let from = 0;
  let to = 1;
  for (let step = 0; step < 24; step += 1) {
    const middle = (from + to) / 2;
    if (bezier(x1, x2, middle) < time) from = middle;
    else to = middle;
  }
  return bezier(y1, y2, from);
}

const curveSteps = Array.from({ length: 25 }, (_, step) => step / 24);
const linear = (points: number[]) => `linear(${points.map((point) => point.toFixed(4)).join(', ')})`;

/**
 * Web: what the tabs and the sheet's end go `further` (`tabsAwayAt`) as CSS timing functions, out and back, for a move of its
 * own inside the one they share. Null in a browser without `linear()`, where they go ahead of what is docked a little.
 */
export function tabsAwayCss(): { out: string; back: string } | null {
  if (typeof CSS === 'undefined' || !CSS.supports?.('transition-timing-function', 'linear(0, 1)')) return null;
  const part = (at: number) => tabsAwayAt(at, 1) - tabsAwayAt(at, 0);
  return { out: linear(curveSteps.map((time) => part(curveAt(time)))), back: linear(curveSteps.map((time) => 1 - part(1 - curveAt(time)))) };
}

/** Whether a screen reader is on (iOS and Android; a browser doesn't say): the tabs then never step away. */
export function useScreenReader(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    let active = true;
    AccessibilityInfo.isScreenReaderEnabled().then((value) => active && setOn(value));
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setOn);
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  return on;
}

/** A page's add action, as the tab bar shows it beside itself. */
export type FloatingActionSpec = {
  label: string;
  onPress: () => void;
  icon: Icon;
};

// The page in front has at most one add action; it is handed to the tab bar, which draws it beside the bar
let action: FloatingActionSpec | null = null;
const actionListeners = new Set<() => void>();

/**
 * The add button as the tab bar draws it: the last action there was (so it can slide out when the page in front has
 * none), and whether there is one now.
 */
export type FloatingAddState = {
  spec: FloatingActionSpec | null;
  present: boolean;
  /** The bar was away while this changed (adding a recipe, then its page): the button jumps, it doesn't slide out in view. */
  instant: boolean;
};
let addState: FloatingAddState = {
  spec: null,
  present: true,
  instant: false,
};

// What the route says about the page in front: whether it has the tab bar, and an add button beside it
let barVisible = true;
let pageHasAdd = true;
// A page whose route has no add button beside the bar (its docked line has the plus) that shows one anyway while it is in
// front: Recipes and Cookbooks on a phone while they are empty, where the search has nothing to find
let addForced = false;

function present() {
  return pageHasAdd || addForced;
}

function setAction(next: FloatingActionSpec | null) {
  action = next;
  // The last button stays, for what it says while it slides away; whether it is there is the route's say
  if (next) addState = { ...addState, spec: next };
  actionListeners.forEach((listener) => listener());
}

/**
 * What `AppTabBar` knows from the route. A page that has an add button has it there from the first moment, so it never
 * leaves and returns while the page loads, and a page without the bar (adding a recipe) takes the bar away as it is,
 * button and all.
 */
export function setFloatingPage({ bar, add }: { bar: boolean; add: boolean }) {
  const cameBack = bar && !barVisible;
  barVisible = bar;
  pageHasAdd = add;
  const shown = present();
  if (bar) addState = { ...addState, present: shown, instant: cameBack };
  actionListeners.forEach((listener) => listener());
}

function setAddForced(next: boolean) {
  if (addForced === next) return;
  addForced = next;
  const shown = present();
  if (barVisible) addState = { ...addState, present: shown, instant: false };
  actionListeners.forEach((listener) => listener());
}

/**
 * While the page is in front, its add action is the one the tab bar shows beside itself. `force` shows it even where the
 * route says the page has none (a page whose docked line has the plus, while that line isn't there).
 */
export function useRegisterFloatingAction(spec: FloatingActionSpec, force = false) {
  const { label, onPress, icon } = spec;
  const navigation = useNavigation();
  // Handed over before the page's frame is painted, so the button is there with the rest of the page; the focus effect
  // below comes after it, and is what takes the button away again
  useLayoutEffect(() => {
    if (!navigation.isFocused()) return;
    setAction({ label, onPress, icon });
    if (force) setAddForced(true);
  }, [navigation, label, onPress, icon, force]);
  useFocusEffect(
    useCallback(() => {
      const mine = { label, onPress, icon };
      setAction(mine);
      if (force) setAddForced(true);
      return () => {
        if (action === mine) setAction(null);
        if (force) setAddForced(false);
      };
    }, [label, onPress, icon, force]),
  );
}

/** The add button for the tab bar to draw (see `FloatingAddState`). */
export function useFloatingAddState(): FloatingAddState {
  return useSyncExternalStore(
    (listener) => {
      actionListeners.add(listener);
      return () => {
        actionListeners.delete(listener);
      };
    },
    () => addState,
    () => addState,
  );
}

/** The add action of the page in front, or null. */
export function useFloatingActionSpec(): FloatingActionSpec | null {
  return useSyncExternalStore(
    (listener) => {
      actionListeners.add(listener);
      return () => {
        actionListeners.delete(listener);
      };
    },
    () => action,
    () => null,
  );
}

// The room a line docked above the bar takes (its height and the gap over it), while the page in front has one: what the
// tab bar puts above itself (timer chips, a toast) goes above the line instead of over it
let dockRoom = 0;
const dockListeners = new Set<() => void>();

/** A docked line tells the tab bar how much room it takes (0 when it has none, or is away). */
export function setFloatingDockRoom(room: number) {
  if (room === dockRoom) return;
  dockRoom = room;
  dockListeners.forEach((listener) => listener());
}

/** The room the docked line of the page in front takes above the bar, or 0. */
export function useFloatingDockRoom(): number {
  return useSyncExternalStore(
    (listener) => {
      dockListeners.add(listener);
      return () => {
        dockListeners.delete(listener);
      };
    },
    () => dockRoom,
    () => 0,
  );
}

/** Which floating controls a page has under it: the tab bar, or the tab bar with an add button beside it. */
export type FloatingKind = 'bar' | 'action';

/** Shorter than this, what comes up for a field is the bar a real keyboard leaves on the screen, not a keyboard to type on. */
export const thinKeyboard = 120;

/**
 * True while the on-screen keyboard is up, when the floating controls step aside so they don't ride up on top of it.
 * On iOS and Android the keyboard says so itself. A browser doesn't, so on a touch device the window being covered stands
 * for it; with a mouse and a real keyboard nothing is covered and this stays false.
 */
export function useKeyboardShown(): boolean {
  const touch = useHasTouch();
  const webUp = useScreenKeyboardUp();
  const shown = useSyncExternalStore(subscribeNativeKeyboard, () => nativeKeyboard > 0, () => false);
  // A browser with a mouse and a real keyboard has nothing to cover
  return Platform.OS === 'web' ? touch && webUp : shown;
}

/**
 * iOS and Android: how tall the on-screen keyboard is, or will be once it has come up (0 without one). From the same
 * place as `useKeyboardShown`, so what asks either of them changes in one update.
 */
export function useKeyboardHeight(): number {
  return useSyncExternalStore(subscribeNativeKeyboard, () => nativeKeyboard, () => 0);
}

/**
 * iOS and Android: `leave` runs when the keyboard is put away without leaving the field (Android's back only hides it),
 * so a docked line lets go of the focus with it. On Android that is as the keyboard starts to go, the moment the line
 * drops back to its place: waiting for its end left the ring and the cursor on a line already at rest. Its end is
 * listened to as well, since a keyboard called back as it came can go without a "will hide". On iOS it is the end only,
 * as the line rides down with the keyboard there. `on` is whether a field is being written in.
 */
export function useLeaveWithKeyboard(on: boolean, leave: () => void) {
  const latest = useRef(leave);
  useEffect(() => {
    latest.current = leave;
  });
  useEffect(() => {
    if (!on || Platform.OS === 'web') return;
    const away = () => latest.current();
    const willHide = Platform.OS === 'android' ? KeyboardEvents.addListener('keyboardWillHide', away) : undefined;
    const didHide = KeyboardEvents.addListener('keyboardDidHide', away);
    return () => {
      willHide?.remove();
      didHide.remove();
    };
  }, [on]);
}

// One answer for the whole app (iOS and Android), so a part mounted while the keyboard is up knows it too, and one missed
// event can be put right in one place
let nativeKeyboard = 0;
const nativeKeyboardListeners = new Set<() => void>();
let stopNativeKeyboard: (() => void) | undefined;

function setNativeKeyboard(height: number) {
  // A real keyboard attached to an iPad or a phone leaves only a thin bar on the screen: that counts as none
  const next = height >= thinKeyboard ? Math.round(height) : 0;
  if (nativeKeyboard === next) return;
  nativeKeyboard = next;
  nativeKeyboardListeners.forEach((listener) => listener());
}

function subscribeNativeKeyboard(listener: () => void) {
  nativeKeyboardListeners.add(listener);
  if (Platform.OS !== 'web' && !stopNativeKeyboard) stopNativeKeyboard = watchNativeKeyboard();
  return () => {
    nativeKeyboardListeners.delete(listener);
    if (nativeKeyboardListeners.size === 0) {
      stopNativeKeyboard?.();
      stopNativeKeyboard = undefined;
    }
  };
}

function watchNativeKeyboard() {
  // Told as the keyboard starts to move, on Android too (React Native's own events there only come once it has)
  const willShow = KeyboardEvents.addListener('keyboardWillShow', (event) => setNativeKeyboard(event.height));
  const willHide = KeyboardEvents.addListener('keyboardWillHide', () => setNativeKeyboard(0));
  // And again once it has stopped: on Android a keyboard that starts up and is called back at once (the field lost its
  // focus as it came) can end without a "will hide", which left the tab bar away until the next keyboard
  const didShow = KeyboardEvents.addListener('keyboardDidShow', (event) => setNativeKeyboard(event.height));
  const didHide = KeyboardEvents.addListener('keyboardDidHide', () => setNativeKeyboard(0));
  let recheck: ReturnType<typeof setTimeout> | undefined;
  const askAgain = () => {
    clearTimeout(recheck);
    recheck = setTimeout(() => setNativeKeyboard(keyboardNow()), sheetGoneSettle);
  };
  // A keyboard up in a sheet (on Android a window of its own) can go with the sheet without ever saying it hid,
  // which left the tab bar away for good: once the last sheet has gone, ask the app's own window
  const unsubscribeSheets = subscribeSheets(() => {
    if (sheets === 0) askAgain();
  });
  // A keyboard that goes while the app is away (the phone locked with it up) says nothing either: ask on coming back
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') askAgain();
  });
  return () => {
    willShow.remove();
    willHide.remove();
    didShow.remove();
    didHide.remove();
    unsubscribeSheets();
    appState.remove();
    clearTimeout(recheck);
  };
}

function keyboardNow() {
  return KeyboardController.isVisible() ? KeyboardController.state().height : 0;
}

// How long after the last sheet went the keyboard is asked about again: its way down is over by then
const sheetGoneSettle = 400;

// A browser says nothing when the focused field is removed from the page, so whatever removes one says so here
/** A focused text field was just removed (web): the keyboard checks again where the focus is. */
export function focusedFieldRemoved() {
  // A moment later, so what came in its place (an add button that was hidden meanwhile) is listening by then
  setTimeout(recheckScreenKeyboard);
}

// Something docked at the bottom of the window (the `Composer`) takes the floating controls' place while it is open,
// keyboard or not (a computer has none)
let docked = 0;
const dockedListeners = new Set<() => void>();

function subscribeDocked(listener: () => void) {
  dockedListeners.add(listener);
  return () => {
    dockedListeners.delete(listener);
  };
}

/** While the calling component is mounted (and `active`), the tab bar and the add button step aside. */
export function useDockedAtBottom(active = true) {
  useEffect(() => {
    if (!active) return;
    docked += 1;
    dockedListeners.forEach((listener) => listener());
    return () => {
      docked -= 1;
      dockedListeners.forEach((listener) => listener());
    };
  }, [active]);
}

/** Whether the floating controls step aside: the on-screen keyboard is up, or something is docked at the bottom. */
export function useFloatingAside(): boolean {
  const keyboard = useKeyboardShown();
  const isDocked = useSyncExternalStore(
    subscribeDocked,
    () => docked > 0,
    () => false,
  );
  return keyboard || isDocked;
}

// A toast over the floating controls (`Toast floating`). The tab bar draws it, above the band behind the bar that covers
// the page: centered above the bar, or on a phone with an add button (`action`) in the button's row, which steps aside
export type RowToast = { title: string; text?: string; kind: FloatingKind; action?: ToastAction };
/** Something to press at the toast's end, e.g. Undo. */
export type ToastAction = { label: string; onPress: () => void };
let rowToast: RowToast | null = null;
const rowToastListeners = new Set<() => void>();

function setRowToast(next: RowToast | null) {
  rowToast = next;
  rowToastListeners.forEach((listener) => listener());
}

/** While `toast` is set (and the calling component mounted), the tab bar shows it (see `RowToast`). */
export function useShowRowToast(toast: RowToast | null) {
  const title = toast?.title;
  const text = toast?.text;
  const kind = toast?.kind;
  const actionLabel = toast?.action?.label;
  // The latest handler, so a new function on every render doesn't hand the toast over again
  const onPress = toast?.action?.onPress;
  const press = useRef(onPress);
  useEffect(() => {
    press.current = onPress;
  }, [onPress]);
  // Only while the page is in front, so a toast (and its Undo) doesn't stay over the next page. A focus effect, not a
  // state, so coming into view or leaving it doesn't render the page again
  useFocusEffect(
    useCallback(() => {
      if (title === undefined || kind === undefined) return;
      const mine: RowToast = { title, text, kind, action: actionLabel === undefined ? undefined : { label: actionLabel, onPress: () => press.current?.() } };
      setRowToast(mine);
      return () => {
        if (rowToast === mine) setRowToast(null);
      };
    }, [title, text, kind, actionLabel]),
  );
}

/** The toast for the tab bar to show in the add button's row, or null (see `useShowRowToast`). */
export function useRowToast(): RowToast | null {
  return useSyncExternalStore(
    (listener) => {
      rowToastListeners.add(listener);
      return () => {
        rowToastListeners.delete(listener);
      };
    },
    () => rowToast,
    () => null,
  );
}

// The sheets up from the bottom (on a phone). The tab bar and what floats over it stay where they are under the
// backdrop (they used to slide away, which only added movement); the keyboard is asked about again once the last has gone

let sheets = 0;
const sheetListeners = new Set<() => void>();

function subscribeSheets(listener: () => void) {
  sheetListeners.add(listener);
  return () => {
    sheetListeners.delete(listener);
  };
}

/** While the calling component is mounted (and `active`), a sheet from the bottom is up. */
export function useSheetUp(active = true) {
  useEffect(() => {
    if (!active) return;
    sheets += 1;
    sheetListeners.forEach((listener) => listener());
    return () => {
      sheets -= 1;
      sheetListeners.forEach((listener) => listener());
    };
  }, [active]);
}

/** An action of the bar while several things are selected (see `useRegisterBarActions`). */
export type BarAction = {
  key: string;
  label: string;
  icon: Icon;
  onPress: () => void;
  /** Nothing selected yet: shown, but it does nothing. */
  disabled?: boolean;
  /** Deleting: in the accent color. */
  destructive?: boolean;
};

// While the page in front is selecting, the tab bar holds what can be done with the selection instead of its tabs
let barActions: BarAction[] | null = null;
const barActionListeners = new Set<() => void>();

function setBarActions(next: BarAction[] | null) {
  if (barActions === next) return;
  barActions = next;
  barActionListeners.forEach((listener) => listener());
}

/**
 * While `actions` is set and the page is in front, the tab bar turns into these actions (and the add button steps
 * aside); null, or leaving the page, brings the tabs back.
 */
export function useRegisterBarActions(actions: BarAction[] | null) {
  // A focus effect, not a state, so coming into view or leaving it doesn't render the page again
  useFocusEffect(
    useCallback(() => {
      if (!actions) return;
      setBarActions(actions);
      return () => setBarActions(null);
    }, [actions]),
  );
}

/** The actions the tab bar holds in place of its tabs, or null for the tabs. */
export function useBarActions(): BarAction[] | null {
  return useSyncExternalStore(
    (listener) => {
      barActionListeners.add(listener);
      return () => {
        barActionListeners.delete(listener);
      };
    },
    () => barActions,
    () => null,
  );
}

// A page in front without layout motion (`StillLayout`): the tab bar, drawn outside the page, steps aside and comes back
// at once there too
let barStill = false;
const barStillListeners = new Set<() => void>();
function subscribeBarStill(listener: () => void) {
  barStillListeners.add(listener);
  return () => {
    barStillListeners.delete(listener);
  };
}
/** Whether the page in front goes without layout motion, for the tab bar. */
export function useFloatingStill(): boolean {
  return useSyncExternalStore(subscribeBarStill, () => barStill, () => false);
}
/** Called by a page without layout motion: `on` while it is in front. */
export function useRegisterFloatingStill(on: boolean) {
  useEffect(() => {
    if (!on) return;
    barStill = true;
    barStillListeners.forEach((listener) => listener());
    return () => {
      barStill = false;
      barStillListeners.forEach((listener) => listener());
    };
  }, [on]);
}
