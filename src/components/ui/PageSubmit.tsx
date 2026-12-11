import { useNavigation } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef, type Ref } from 'react';
import { Easing, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { controlHeight, motion, pagePadding, pageTopPadding, pageWidth, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { Button } from './Button';
import { useTitlePassed } from './CollapsingTitle';
import { Scrim } from './Scrim';
import { useKeyboardShown } from './floating';
import { usePageScroll, type PageScroll } from './scrollContext';
import { Text } from './Text';
import { useCompact } from './useCompact';
import { Animated } from './animated';

type Props = {
  /** "Save", "Save changes". */
  label: string;
  onPress: () => void;
  busy?: boolean;
  /** The keyboard shortcut, shown in the button where there is a keyboard ("⌘ Enter"). */
  hint?: string;
  /** A problem with saving that has no field of its own, shown right above the button on a phone. */
  error?: string | null;
  /** Where it sits. A page puts it after its scroll view and it finds its place; the catalog shows it in place. */
  placement?: 'page' | 'inline';
  /** Forces the phone or the wider shape (the catalog). */
  compact?: boolean;
  /** From 640px: the button's size once drawn, for the room beside the title (`useTitleRoom`). */
  onLayout?: (event: { nativeEvent: { layout: { width: number } } }) => void;
  ref?: Ref<ComponentRef<typeof View>>;
};

/**
 * The one Save button of a form page, always in reach, like a page's add button: on a phone docked at the bottom of the
 * window, full width, floating over the page like the tab bar, with the same translucent fade behind it (`Scrim`, from
 * the window's bottom edge to the button's top) so the page scrolls on behind it, and above the keyboard while it is up;
 * from 640px on the title's line at the content's right edge, scrolling with it, and once the large title has
 * scrolled under the navigation bar it goes there too, on the bar's right, so it never covers the page. The page leaves
 * room for it with `usePageSubmitRoom` (its end on a phone, the title's line from 640px). On iOS and Android a focused field is kept above it, as the system only keeps one clear of the keyboard: the page passes
 * it as its `Screen`'s `over`, and it tells that page how much of it it covers (`coverBottom` of `usePageScroll`). On
 * the keyboard it leaves out the room for the home indicator, which the keyboard covers, like the `Composer`.
 */
export function PageSubmit({ label, onPress, busy, hint, error, placement = 'page', compact: forceCompact, onLayout, ref }: Props) {
  const layoutCompact = useCompact();
  const compact = forceCompact ?? layoutCompact;
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const keyboard = useKeyboardShown();
  const page = usePageScroll();
  const inline = placement === 'inline';

  if (compact) {
    return (
      <View pointerEvents="box-none" style={inline ? styles.dockInline : styles.dock}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Scrim id="pageSubmitScrim" />
        </View>
        <View
          pointerEvents="box-none"
          onLayout={inline ? undefined : (event) => coverPage(page, event.nativeEvent.layout.height)}
          style={[styles.band, { paddingBottom: spacing.m + (inline || keyboard ? 0 : insets.bottom) }]}
        >
          {error ? <Text variant="error">{error}</Text> : null}
          <Button ref={ref} label={label} onPress={onPress} busy={busy} disabled={busy} />
        </View>
        {inline ? null : <Uncover page={page} />}
      </View>
    );
  }

  if (inline) {
    return (
      <View pointerEvents="box-none" onLayout={onLayout} style={styles.inlineWide}>
        <Button ref={ref} fit label={label} hint={hint} onPress={onPress} busy={busy} disabled={busy} />
      </View>
    );
  }
  // The content is a centered column on a wide window: the button ends on its right edge
  const right = Math.max(0, (width - pageWidth) / 2) + pagePadding;
  return (
    <OnTitleLine top={pageTopPadding(width)} right={right} onLayout={onLayout} buttonRef={ref} {...{ label, onPress, busy, hint }} />
  );
}

type TitleLineProps = Pick<Props, 'label' | 'onPress' | 'busy' | 'hint' | 'onLayout'> & {
  top: number;
  right: number;
  buttonRef: Props['ref'];
};

/**
 * From 640px: on the large title's line, scrolling with it, while it is in view; once it has gone under the navigation
 * bar, on the bar's right (small, like the bar's title), so it never covers the page. On the title's line it is clipped
 * at the bar's edge as it scrolls under it; each copy fades and rises as the small title does (`BarTitle`). A focused
 * button keeps the focus as it moves, and whichever copy shows gets the page's `ref`.
 */
function OnTitleLine({ top, right, onLayout, buttonRef, label, onPress, busy, hint }: TitleLineProps) {
  const navigation = useNavigation();
  const page = usePageScroll();
  const passed = useTitlePassed();
  const inPage = useFade(!passed, -rise);
  const inBar = useFade(passed, rise);

  // Scrolls with the title, as part of the page (the scroll view has its own layer, so this follows its scroll events)
  const [scrolled] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!page) return;
    const follow = () => scrolled.setValue(-page.offset());
    follow();
    return page.subscribe(follow);
  }, [page, scrolled]);

  // The two copies, and the page's ref on the one that shows
  const pageCopy = useRef<ViewHandle | null>(null);
  const barCopy = useRef<ViewHandle | null>(null);
  const focusOnArrival = useRef<'page' | 'bar' | null>(null);
  const attach = (which: 'page' | 'bar') => (node: ViewHandle | null) => {
    (which === 'page' ? pageCopy : barCopy).current = node;
    const showing = which === 'bar' ? passed : !passed;
    if (!showing) return;
    setRef(buttonRef, node);
    if (node && focusOnArrival.current === which) {
      focusOnArrival.current = null;
      node.focus();
    }
  };
  const attachPage = attach('page');
  const attachBar = attach('bar');
  // A focused button moves its focus along to the copy that takes its place (only a browser has a focused button)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const leaving = passed ? pageCopy.current : barCopy.current;
    if (!leaving || (document.activeElement as unknown) !== leaving) return;
    const arriving = passed ? barCopy.current : pageCopy.current;
    if (arriving) arriving.focus();
    else focusOnArrival.current = passed ? 'bar' : 'page';
  }, [passed]);

  // The bar's button is set only when something about it changes (not on every keystroke in the form), and taken out
  // of the bar once the page goes (or narrows to a phone's shape)
  const press = useRef(onPress);
  useEffect(() => {
    press.current = onPress;
  });
  // iOS and Android keep their own room at the bar's edge (16), the web none
  const barEnd = Platform.OS === 'web' ? right : Math.max(0, right - spacing.l);
  const showBar = inBar.mounted;
  useEffect(() => {
    navigation.setOptions({
      headerRight: showBar
        ? () => (
            <Animated.View
              pointerEvents={passed ? 'box-none' : 'none'}
              aria-hidden={!passed}
              style={{ marginEnd: barEnd, opacity: inBar.opacity, transform: [{ translateY: inBar.offset }] }}
            >
              <Button ref={attachBar} fit size="small" label={label} hint={hint} onPress={() => press.current()} busy={busy} disabled={busy} />
            </Animated.View>
          )
        : undefined,
    });
    // attachBar only reads refs and `passed`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navigation, showBar, passed, barEnd, label, hint, busy, inBar.opacity, inBar.offset]);
  useEffect(() => () => navigation.setOptions({ headerRight: undefined }), [navigation]);

  return inPage.mounted ? (
    // Clipped at the page's top edge, the bar's bottom, as it scrolls under it with the title
    <View pointerEvents="box-none" style={[styles.titleLine, { right, height: top + controlHeight }]}>
      <Animated.View
        pointerEvents={passed ? 'none' : 'box-none'}
        aria-hidden={passed}
        onLayout={onLayout}
        style={{
          marginTop: top,
          opacity: inPage.opacity,
          transform: [{ translateY: Animated.add(inPage.offset, scrolled) }],
        }}
      >
        <Button ref={attachPage} fit label={label} hint={hint} onPress={onPress} busy={busy} disabled={busy} />
      </Animated.View>
    </View>
  ) : null;
}

type ViewHandle = ComponentRef<typeof View>;

function setRef<T>(ref: Ref<T> | undefined, value: T | null) {
  if (typeof ref === 'function') ref(value);
  else if (ref) (ref as { current: T | null }).current = value;
}

// How far the button rises while it fades, as the bar's small title does
const rise = 6;

/** Fades in or out, moving `away` px while it is out; gone from the tree once it has faded out, so it can't take the focus. */
function useFade(visible: boolean, away: number) {
  const reduce = useReduceMotion();
  const [opacity] = useState(() => new Animated.Value(visible ? 1 : 0));
  const [offset] = useState(() => new Animated.Value(visible ? 0 : away));
  // Whether it has finished fading out; back as soon as it is to show again
  const [gone, setGone] = useState(!visible);
  const [was, setWas] = useState(visible);
  if (was !== visible) {
    setWas(visible);
    if (visible) setGone(false);
  }

  useEffect(() => {
    if (reduce) {
      opacity.setValue(visible ? 1 : 0);
      offset.setValue(0);
      return;
    }
    const timing = { duration: motion.fast, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web' };
    const animation = Animated.parallel([
      Animated.timing(opacity, { ...timing, toValue: visible ? 1 : 0 }),
      Animated.timing(offset, { ...timing, toValue: visible ? 0 : away }),
    ]);
    animation.start(({ finished }) => {
      if (finished && !visible) setGone(true);
    });
    return () => animation.stop();
  }, [visible, reduce, opacity, offset, away]);

  return { opacity, offset, mounted: visible || (!gone && !reduce) };
}

/** How much room a page leaves for its `PageSubmit`: at the end of its content on a phone, so its end scrolls above it. */
export function usePageSubmitRoom(): number {
  const insets = useSafeAreaInsets();
  return controlHeight + spacing.m * 2 + insets.bottom + spacing.xl;
}

/** Keeps the room for the button free beside the title from 640px, measured from the button as it is drawn. */
export function useTitleRoom() {
  const [room, setRoom] = useState(0);
  return {
    spacer: <View style={{ width: room, height: controlHeight }} />,
    measure: (event: { nativeEvent: { layout: { width: number } } }) => setRoom(event.nativeEvent.layout.width),
  };
}

// The browser keeps a focused field in view by itself, above its keyboard and clear of what floats over the page
function coverPage(page: PageScroll | null, height: number) {
  if (Platform.OS !== 'web') page?.coverBottom(height);
}

/** Once the button is gone, nothing covers its page any more. */
function Uncover({ page }: { page: PageScroll | null }) {
  useEffect(() => () => coverPage(page, 0), [page]);
  return null;
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  dockInline: { alignSelf: 'stretch' },
  band: {
    paddingHorizontal: pagePadding,
    gap: spacing.s,
  },
  titleLine: { position: 'absolute', top: 0, overflow: 'hidden' },
  inlineWide: { flexDirection: 'row' },
});
