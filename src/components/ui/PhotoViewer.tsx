import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  Easing,
  Image as NativeImage,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type GestureResponderEvent,
  type PanResponderGestureState,
  type ViewStyle,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, compactBelow, contentEdge, contentWidth, controlHeight, motion, radius, spacing, textStyles } from '@/theme';

import { useReduceMotion } from './Appear';
import { withTap } from './haptics';
import { IconButton } from './IconButton';
import { CaretLeftIcon, CaretRightIcon, XIcon } from './icons';
import { Photo } from './Photo';
import { Text } from './Text';
import { Animated } from './animated';
import { shadow } from './shadow';

export type ViewerPhoto = {
  /** Stays the same for a photo while the viewer is open. */
  key: string;
  source: string | number | null;
  /** Width / height, while the photo's own size isn't known yet (it is looked up). A cover is 4:3. */
  ratio?: number;
};

type Props = {
  photos: ViewerPhoto[];
  /** The photo it opens on. */
  index: number;
  /** At the top beside the close button, and the name of its tile: the recipe's title, or "Page 2 of 4". */
  caption: (index: number) => string;
  /** What the photo shows, for screen readers. */
  photoLabel: (index: number) => string;
  closeLabel: string;
  previousLabel: string;
  nextLabel: string;
  /** Called once it has gone (after its way out): the page stops showing it. */
  onClose: () => void;
  /** Shows it open at once, without its fade (the atlas and the catalog), zoomed in this far if given. */
  still?: boolean;
  zoom?: number;
};

type Rect = { x: number; y: number; width: number; height: number };

const useNative = Platform.OS !== 'web';
const easeIn = Easing.bezier(0.2, 0.8, 0.2, 1);
const easeOut = Easing.bezier(0.4, 0, 1, 1);
const maxZoom = 4;
const tapZoom = 2.5;
/** A press that moves less than this is a tap. */
const slop = 8;
/** How far a swipe sideways goes to change the page, and how far down to close (or a quick flick). */
const pageSwipe = 50;
const closeSwipe = 90;
const flick = 0.3;
const doubleTap = 300;
/** Pulled down this far, the photo is at its smallest (0.8) and the frame at its faintest (0.25). */
const pullRange = 300;
const tileWidth = 48;
const tileHeight = 64;
/** How far the ring round the page shown sits outside its tile: 2 of ring and 3 of the sheet between. */
const tileRing = 5;
/** The size of the buttons' icons (`IconButton`'s default). */
const iconSize = 24;

// Whether the last press was a mouse (a click zooms) or a finger (a double-tap zooms)
let lastPointer: string | null = null;
if (Platform.OS === 'web' && typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (event) => (lastPointer = event.pointerType), true);
}

/**
 * Where everything goes in a window of this size, laid out like every page: the top row on the frame (the caption on the
 * left, the close button's icon on the content's right edge), under it the sheet down to the window's bottom, the page
 * tiles centred at its bottom, and the photo centred in the sheet's room above them.
 */
function layout(width: number, height: number, top: number, bottom: number, ratio: number, captionHeight: number, count: number) {
  const compact = width < compactBelow;
  const pages = count > 1;
  const edge = compact ? spacing.l : contentEdge(width);
  // The row is as tall as the close button, or the caption with its room above and below
  const rowTop = top + (compact ? spacing.s : spacing.xl);
  const captionInset = (controlHeight - textStyles.barTitle.lineHeight) / 2;
  const rowHeight = Math.max(controlHeight, captionHeight + 2 * captionInset);
  const sheetTop = rowTop + rowHeight + (compact ? spacing.s : spacing.l);
  // The sheet's room for the photo: 16 (24 from 640px) inside its top edge, and above the tiles or the window's bottom
  const inset = compact ? spacing.l : spacing.xl;
  const stripTop = height - bottom - (compact ? spacing.xl : spacing.xxl) - tileHeight;
  const photoTop = sheetTop + inset;
  const roomBottom = pages ? stripTop - inset : height - bottom - (compact ? spacing.xl : spacing.xxl);
  const roomWidth = compact ? width - 2 * spacing.l : Math.min(contentWidth, width - 2 * edge) - (pages ? 2 * (controlHeight + spacing.xl) : 0);
  const roomHeight = Math.max(120, roomBottom - photoTop);
  const photoWidth = Math.min(roomWidth, roomHeight * ratio);
  const photo: Rect = { x: (width - photoWidth) / 2, y: photoTop + (roomHeight - photoWidth / ratio) / 2, width: photoWidth, height: photoWidth / ratio };
  // The button is 48 wide with its 24 icon in the middle: the icon's edge sits on the content's edge
  const buttonInset = (controlHeight - iconSize) / 2;
  const stripWidth = count * tileWidth + (count - 1) * spacing.m;
  return {
    compact,
    sheetTop,
    photo,
    caption: { x: edge, y: rowTop + captionInset, width: width - 2 * edge - controlHeight + buttonInset - spacing.s },
    strip: { x: (width - stripWidth) / 2, y: stripTop },
    close: { x: width - edge - controlHeight + buttonInset, y: rowTop },
  };
}

type Frame = ReturnType<typeof layout>;
type Zoom = { scale: number; x: number; y: number };
type Live = { width: number; height: number; shown: Frame; zoom: Zoom };

/** Whether the point (x, y) of the window is on the photo shown, as it is zoomed. */
function onPhotoIn({ width: w, height: h, shown: s, zoom: z }: Live, x: number, y: number) {
  const left = w / 2 + (s.photo.x - w / 2) * z.scale + z.x;
  const top = h / 2 + (s.photo.y - h / 2) * z.scale + z.y;
  return x >= left && x <= left + s.photo.width * z.scale && y >= top && y <= top + s.photo.height * z.scale;
}

/** Where a press is in the window (on the web, React Native's page coordinates count the page's scrolling). */
function inWindow(x: number, y: number) {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return { x, y };
  return { x: x - window.scrollX, y: y - window.scrollY };
}

/** What the viewer's page tells its controller, again on every render. */
type Current = {
  width: number;
  height: number;
  shown: Frame;
  reduce: boolean;
  count: number;
  index: number;
  onClose: () => void;
  setIndex: (index: number) => void;
  setZoomed: (zoomed: boolean) => void;
};

/**
 * The viewer's motion and gestures, made once and kept: its animated values, and what its gestures keep between their
 * events (the zoom, the gesture under way, the last tap), so a render in the middle of a pinch can't reset them.
 */
function createViewer(start: number, startWidth: number, still: boolean) {
  // On the native driver from the start: the fingers set them on every move, which would otherwise go through a render
  const value = (to: number) => new Animated.Value(to, useNative ? { useNativeDriver: true } : undefined);
  const values = {
    // The whole viewer fades in (once its photo's shape is known) and out
    open: value(still ? 1 : 0),
    // 1 while zoomed: the caption, tiles and arrows step aside
    bare: value(0),
    pager: value(-start * startWidth),
    pull: value(0),
    zoomScale: value(1),
    zoomX: value(0),
    zoomY: value(0),
  };
  let now: Current | null = null;
  let zoom: Zoom = { scale: 1, x: 0, y: 0 };
  let mode: null | 'pan' | 'page' | 'pull' | 'pinch' = null;
  let startZoom: Zoom = zoom;
  let pinch = { distance: 0, x: 0, y: 0 };
  let lastTap = 0;
  let opened = still;
  let closing = false;
  const live = (): Live => ({ width: now!.width, height: now!.height, shown: now!.shown, zoom });
  const timing = (target: Animated.Value, toValue: number, duration: number, easing = easeIn) =>
    Animated.timing(target, { toValue, duration: now?.reduce ? 0 : duration, easing, useNativeDriver: useNative });

  const setZoom = (scale: number, x: number, y: number, animate: boolean, time: number = motion.base) => {
    zoom = { scale, x, y };
    now?.setZoomed(scale > 1.01);
    const duration = animate ? time : 0;
    Animated.parallel([
      timing(values.zoomScale, scale, duration),
      timing(values.zoomX, x, duration),
      timing(values.zoomY, y, duration),
      timing(values.bare, scale > 1.01 ? 1 : 0, motion.fast),
    ]).start();
  };

  /** The zoom that keeps the photo over as much of the window as it can: centred while smaller, covering it once larger. */
  const clamp = (scale: number, x: number, y: number): Zoom => {
    const { width: w, height: h, shown: s } = live();
    const fit = (offset: number, start: number, size: number, window: number) => {
      const near = window / 2 + (start - window / 2) * scale;
      if (size * scale <= window) return (window - size * scale) / 2 - near;
      return Math.min(-near, Math.max(window - near - size * scale, offset));
    };
    return { scale, x: fit(x, s.photo.x, s.photo.width, w), y: fit(y, s.photo.y, s.photo.height, h) };
  };

  /** Zooms to `scale`, keeping the point (x, y) of the window where it is. */
  const zoomAt = (scale: number, x: number, y: number, animate: boolean) => {
    if (!now) return;
    const { width: w, height: h } = now;
    const to = Math.max(1, Math.min(maxZoom, scale));
    if (to <= 1.01) return setZoom(1, 0, 0, animate);
    const ux = w / 2 + (x - w / 2 - zoom.x) / zoom.scale;
    const uy = h / 2 + (y - h / 2 - zoom.y) / zoom.scale;
    const next = clamp(to, x - w / 2 - (ux - w / 2) * to, y - h / 2 - (uy - h / 2) * to);
    setZoom(next.scale, next.x, next.y, animate);
  };

  const goTo = (next: number) => {
    if (!now) return;
    const to = Math.max(0, Math.min(now.count - 1, next));
    if (to !== now.index && zoom.scale > 1) setZoom(1, 0, 0, false);
    now.index = to;
    now.setIndex(to);
    timing(values.pager, -to * now.width, motion.base).start();
  };

  /**
   * A quick fade in, once the photo's shape is known (docs/mocks/photo-viewer.html: a grow and then a 200ms fade were
   * tried, both too distracting; none at all was too abrupt).
   */
  const open = () => {
    if (opened || !now) return;
    opened = true;
    timing(values.open, 1, motion.quick).start();
  };

  /** A quick fade out from wherever it is (zoomed in, pulled down). */
  const dismiss = () => {
    if (closing || !now) return;
    closing = true;
    const { onClose } = now;
    timing(values.open, 0, motion.quick, easeOut).start(() => onClose());
  };

  const touchesOf = (event: GestureResponderEvent) => event.nativeEvent.touches ?? [];
  const pinchOf = (event: GestureResponderEvent) => {
    const [a, b] = touchesOf(event);
    const pa = inWindow(a.pageX, a.pageY);
    const pb = inWindow(b.pageX, b.pageY);
    return { distance: Math.hypot(pa.x - pb.x, pa.y - pb.y), x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
  };
  /** The pull or the page swipe under way goes back, as when a second finger turns it into a pinch. */
  const settle = () => {
    if (!now) return;
    timing(values.pull, 0, motion.back).start();
    timing(values.pager, -now.index * now.width, motion.back).start();
  };
  const startPinch = (event: GestureResponderEvent) => {
    if (mode === 'pull' || mode === 'page') settle();
    mode = 'pinch';
    pinch = pinchOf(event);
    startZoom = zoom;
  };

  const move = (event: GestureResponderEvent, state: PanResponderGestureState) => {
    if (!now) return;
    const { width: w, height: h, index, count } = now;
    if (touchesOf(event).length >= 2) {
      if (mode !== 'pinch') startPinch(event);
      const at = pinchOf(event);
      const scale = Math.max(0.8, Math.min(maxZoom, (startZoom.scale * at.distance) / Math.max(1, pinch.distance)));
      // The point under the fingers at the start stays under them
      const ux = w / 2 + (pinch.x - w / 2 - startZoom.x) / startZoom.scale;
      const uy = h / 2 + (pinch.y - h / 2 - startZoom.y) / startZoom.scale;
      zoom = { scale, x: at.x - w / 2 - (ux - w / 2) * scale, y: at.y - h / 2 - (uy - h / 2) * scale };
      values.zoomScale.setValue(zoom.scale);
      values.zoomX.setValue(zoom.x);
      values.zoomY.setValue(zoom.y);
      return;
    }
    if (mode === 'pinch') return;
    if (!mode) {
      if (Math.abs(state.dx) < slop && Math.abs(state.dy) < slop) return;
      if (zoom.scale > 1.01) mode = 'pan';
      else if (lastPointer === 'mouse') return;
      else if (state.dy > Math.abs(state.dx)) mode = 'pull';
      else if (count > 1) mode = 'page';
      else return;
    }
    if (mode === 'pan') {
      zoom = clamp(zoom.scale, startZoom.x + state.dx, startZoom.y + state.dy);
      values.zoomX.setValue(zoom.x);
      values.zoomY.setValue(zoom.y);
    } else if (mode === 'pull') values.pull.setValue(Math.max(0, state.dy));
    else if (mode === 'page') {
      // Past the first or the last page it gives only a little
      const edge = (index === 0 && state.dx > 0) || (index === count - 1 && state.dx < 0);
      values.pager.setValue(-index * w + (edge ? state.dx / 3 : state.dx));
    }
  };

  const release = (_event: GestureResponderEvent, state: PanResponderGestureState) => {
    const was = mode;
    mode = null;
    if (!now) return;
    const { width: w, index, count } = now;
    if (was === 'pinch') {
      if (zoom.scale < 1) return setZoom(1, 0, 0, true, motion.back);
      const next = clamp(zoom.scale, zoom.x, zoom.y);
      return setZoom(next.scale, next.x, next.y, true);
    }
    if (was === 'pull') {
      if (state.dy > closeSwipe || state.vy > flick) dismiss();
      else timing(values.pull, 0, motion.back).start();
      return;
    }
    if (was === 'page') {
      const next = state.dx < -pageSwipe || state.vx < -flick ? index + 1 : state.dx > pageSwipe || state.vx > flick ? index - 1 : index;
      if (next < 0 || next >= count || next === index) timing(values.pager, -index * w, motion.back).start();
      else goTo(next);
      return;
    }
    if (was === 'pan') return setZoom(zoom.scale, zoom.x, zoom.y, false);
    // A tap: beside the photo it closes; on it a double-tap (a click with a mouse) zooms in, and back out
    if (Math.abs(state.dx) > slop || Math.abs(state.dy) > slop) return;
    const point = inWindow(state.x0, state.y0);
    if (!onPhotoIn(live(), point.x, point.y)) {
      if (zoom.scale <= 1.01) dismiss();
      return;
    }
    const time = Date.now();
    if (lastPointer !== 'mouse' && time - lastTap >= doubleTap) {
      lastTap = time;
      return;
    }
    lastTap = 0;
    if (zoom.scale > 1.01) setZoom(1, 0, 0, true);
    else zoomAt(tapZoom, point.x, point.y, true);
  };

  const responder = PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: () => true,
    onPanResponderGrant: (event) => {
      mode = null;
      startZoom = zoom;
      if (touchesOf(event).length >= 2) startPinch(event);
    },
    onPanResponderMove: move,
    onPanResponderRelease: release,
    // Taken away (the system's back gesture): what was under way goes back, and it is never a tap
    onPanResponderTerminate: () => {
      const was = mode;
      mode = null;
      if (was === 'pull' || was === 'page') settle();
      else if (was === 'pinch' || was === 'pan') {
        const next = zoom.scale < 1 ? { scale: 1, x: 0, y: 0 } : clamp(zoom.scale, zoom.x, zoom.y);
        setZoom(next.scale, next.x, next.y, true, motion.back);
      }
    },
    onPanResponderTerminationRequest: () => false,
  });

  return {
    values,
    handlers: responder.panHandlers,
    update: (next: Current) => {
      now = next;
    },
    open,
    dismiss,
    goTo,
    zoomAt,
    /** Ctrl and the wheel, at the pointer. */
    wheel: (deltaY: number, x: number, y: number) => zoomAt(zoom.scale * Math.exp(-deltaY / 200), x, y, false),
    /** What a click on (x, y) would do, for the cursor. */
    cursorAt: (x: number, y: number) => (!now || !onPhotoIn(live(), x, y) ? 'default' : zoom.scale > 1.01 ? 'zoom-out' : 'zoom-in'),
    isZoomed: () => zoom.scale > 1.01,
  };
}

/**
 * A photo the person added, large: it fades in quickly (90ms) laid out like every page, its caption and the close button in a row on
 * the frame at the top, the photo on a sheet under it and, for the pages of a photo import, their tiles centred at the
 * sheet's bottom to go between them (and previous and
 * next beside it from 640px). Double-tap (a click with a mouse) zooms to 2.5× at that point and back, pinching (Ctrl and
 * the wheel) zooms up to 4×, a drag looks around while zoomed; swiping sideways changes the page; pulling down, a tap
 * beside the photo, the cross, Esc or Android's back fade it out. docs/mocks/photo-viewer.html.
 */
export function PhotoViewer({ photos, index: start, caption, photoLabel, closeLabel, previousLabel, nextLabel, onClose, still = false, zoom }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reduce = useReduceMotion();
  const [index, setIndex] = useState(start);
  const [zoomed, setZoomed] = useState(false);
  const [viewer] = useState(() => createViewer(start, width, still));
  const { open, bare, pager, pull, zoomScale, zoomX, zoomY } = viewer.values;
  const pages = photos.length > 1;
  // A photo already on the page shows at once; one still loading as it opened fades in when it comes, as everywhere
  const [loaded] = useState(() => new Set(photos.filter((photo) => photo.source !== null).map((photo) => photo.key)));

  // The photos' own shapes, looked up as they are opened
  const [ratios, setRatios] = useState<Record<string, number>>({});
  useEffect(() => {
    let alive = true;
    for (const photo of photos) {
      if (typeof photo.source !== 'string' || photo.ratio !== undefined || photo.key in ratios) continue;
      // A photo that can't be measured is known too (0): it keeps the shape it was given
      const known = (ratio: number) => alive && setRatios((all) => ({ ...all, [photo.key]: ratio }));
      NativeImage.getSize(photo.source, (w, h) => known(w > 0 && h > 0 ? w / h : 0), () => known(0));
    }
    return () => {
      alive = false;
    };
  }, [photos, ratios]);

  // The caption takes one line or two; the photo makes room for what it takes
  const [captionHeight, setCaptionHeight] = useState<number | null>(null);
  const frames = useMemo(
    () =>
      photos.map((photo) =>
        layout(width, height, insets.top, insets.bottom, ratios[photo.key] || photo.ratio || 4 / 3, captionHeight ?? textStyles.barTitle.lineHeight, photos.length),
      ),
    [photos, ratios, width, height, insets.top, insets.bottom, captionHeight],
  );
  const shown = frames[index];

  useLayoutEffect(() => {
    viewer.update({ width, height, shown, reduce, count: photos.length, index, onClose, setIndex, setZoomed });
  }, [viewer, width, height, shown, reduce, photos.length, index, onClose]);
  // It fades in only once its shape is known, so it doesn't change shape as it appears
  const first = photos[start];
  const sized = !first || first.ratio !== undefined || typeof first.source !== 'string' || first.key in ratios;
  useEffect(() => {
    if (captionHeight !== null && sized && !still) viewer.open();
  }, [captionHeight, sized, still, viewer]);
  // Shown zoomed (the atlas, the catalog), once it knows its place
  useEffect(() => {
    if (still && zoom && captionHeight !== null) viewer.zoomAt(zoom, width / 2, shown.photo.y + shown.photo.height / 2, false);
  }, [still, zoom, captionHeight, viewer, width, shown]);
  // Keep the pages in place when the window changes size
  useEffect(() => {
    pager.setValue(-index * width);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width, pager]);

  // The keyboard goes to the close button, so Esc, Tab and Enter start there (the web)
  const close = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    if (Platform.OS !== 'web' || still) return;
    const timer = setTimeout(() => (close.current as unknown as HTMLElement | null)?.focus?.(), motion.quick);
    return () => clearTimeout(timer);
  }, [still]);
  // Once it has gone, the keyboard goes back to what opened it (the web)
  useEffect(() => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') return;
    const opener = document.activeElement as HTMLElement | null;
    return () => opener?.focus?.({ preventScroll: true });
  }, []);

  // Esc closes and the arrow keys go between pages; Ctrl and the wheel (a trackpad's pinch) zooms at the pointer; the
  // cursor over the photo says what a click does, beside it nothing (the web)
  const surface = useRef<ComponentRef<typeof View>>(null);
  useEffect(() => {
    const node = surface.current as unknown as HTMLElement | null;
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !node?.addEventListener) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') viewer.dismiss();
      else if (viewer.isZoomed()) return;
      else if (event.key === 'ArrowRight') viewer.goTo(index + 1);
      else if (event.key === 'ArrowLeft') viewer.goTo(index - 1);
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return;
      event.preventDefault();
      viewer.wheel(event.deltaY, event.clientX, event.clientY);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') node.style.cursor = viewer.cursorAt(event.clientX, event.clientY);
    };
    window.addEventListener('keydown', onKey);
    node.addEventListener('wheel', onWheel, { passive: false });
    node.addEventListener('pointermove', onMove);
    return () => {
      window.removeEventListener('keydown', onKey);
      node.removeEventListener('wheel', onWheel);
      node.removeEventListener('pointermove', onMove);
    };
  }, [viewer, index]);

  const pulled = { inputRange: [0, pullRange], extrapolate: 'clamp' as const };
  const fadeOnPull = pull.interpolate({ inputRange: [0, 24], outputRange: [1, 0], extrapolate: 'clamp' });
  const backdrop = pull.interpolate({ ...pulled, outputRange: [1, 0.25] });
  // Zoomed in, everything but the photo goes, the close button too: zooming back out brings it back
  const chromeOpacity = Animated.multiply(fadeOnPull, bare.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }));
  const arrowTop = shown.photo.y + shown.photo.height / 2 - controlHeight / 2;

  return (
    <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent onRequestClose={viewer.dismiss}>
      {/* Dark icons over the light frame: a Modal is a window of its own on Android */}
      <StatusBar style="dark" />
      <Animated.View style={[styles.window, { opacity: open }]} accessibilityViewIsModal>
        <Animated.View style={[styles.backdrop, { opacity: backdrop }]}>
          <View style={[styles.sheet, { top: shown.sheetTop }]} />
        </Animated.View>
        <Animated.View style={[styles.track, { transform: [{ translateX: pager }] }]} pointerEvents="none">
          {photos.map((photo, at) => {
            const frame = frames[at].photo;
            const current = at === index;
            return (
              <View key={photo.key} style={[styles.slide, { left: at * width, width, height }]}>
                <Animated.View
                  style={[
                    StyleSheet.absoluteFill,
                    current && {
                      transform: [
                        { translateY: pull },
                        { scale: pull.interpolate({ ...pulled, outputRange: [1, 0.8] }) },
                        { translateX: zoomX },
                        { translateY: zoomY },
                        { scale: zoomScale },
                      ],
                    },
                  ]}
                >
                  <View style={[styles.photo, { left: frame.x, top: frame.y, width: frame.width, height: frame.height }]}>
                    {/* The shadow outside, the rounded clip inside: iOS clips a shadow on a view that clips */}
                    <View style={styles.clip}>
                      <Photo fill instant={loaded.has(photo.key)} source={photo.source} label={photoLabel(at)} style={styles.loading} />
                    </View>
                  </View>
                </Animated.View>
              </View>
            );
          })}
        </Animated.View>
        {/* Takes every press and drag that isn't on a button */}
        <View ref={surface} style={[StyleSheet.absoluteFill, Platform.OS === 'web' && webSurface]} {...viewer.handlers} />
        {/* First, so the keyboard starts on it (the web's dialog focuses its first button) */}
        <Animated.View
          pointerEvents={zoomed ? 'none' : 'box-none'}
          style={[styles.button, { left: shown.close.x, top: shown.close.y, opacity: chromeOpacity }]}
        >
          <IconButton ref={close} icon={XIcon} label={closeLabel} onPress={viewer.dismiss} />
        </Animated.View>

        <Animated.View pointerEvents="none" style={[styles.caption, { left: shown.caption.x, top: shown.caption.y, width: shown.caption.width, opacity: chromeOpacity }]}>
          <Text
            variant="barTitle"
            numberOfLines={2}
            onLayout={(event) => setCaptionHeight(Math.round(event.nativeEvent.layout.height))}
          >
            {caption(index)}
          </Text>
        </Animated.View>
        {pages ? (
          <Animated.View pointerEvents={zoomed ? 'none' : 'box-none'} style={[styles.strip, { left: shown.strip.x, top: shown.strip.y, opacity: chromeOpacity }]}>
            {photos.map((photo, at) => (
              <Pressable
                key={photo.key}
                accessibilityRole="button"
                accessibilityLabel={caption(at)}
                accessibilityState={{ selected: at === index }}
                onPress={withTap(() => viewer.goTo(at))}
                style={styles.tile}
              >
                <View style={styles.tileClip}>
                  <Photo fill instant={loaded.has(photo.key)} source={photo.source} label="" style={styles.loading} />
                </View>
                {at === index ? <View style={styles.tileShown} /> : null}
              </Pressable>
            ))}
          </Animated.View>
        ) : null}
        {pages && !shown.compact && index > 0 ? (
          <Animated.View pointerEvents={zoomed ? 'none' : 'box-none'} style={[styles.button, { left: shown.photo.x - spacing.xl - controlHeight, top: arrowTop, opacity: chromeOpacity }]}>
            <IconButton icon={CaretLeftIcon} label={previousLabel} onPress={() => viewer.goTo(index - 1)} />
          </Animated.View>
        ) : null}
        {pages && !shown.compact && index < photos.length - 1 ? (
          <Animated.View pointerEvents={zoomed ? 'none' : 'box-none'} style={[styles.button, { left: shown.photo.x + shown.photo.width + spacing.xl, top: arrowTop, opacity: chromeOpacity }]}>
            <IconButton icon={CaretRightIcon} label={nextLabel} onPress={() => viewer.goTo(index + 1)} />
          </Animated.View>
        ) : null}
      </Animated.View>
    </Modal>
  );
}

/** The browser leaves pinching and scrolling to the viewer (the web). */
const webSurface = { touchAction: 'none' } as ViewStyle;

const styles = StyleSheet.create({
  window: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.frame },
  track: { ...StyleSheet.absoluteFill },
  slide: { position: 'absolute', top: 0 },
  photo: { position: 'absolute', borderRadius: radius.medium, ...shadow.raised },
  // A photo still loading: the track's grey in its shape
  loading: { backgroundColor: colors.track },
  clip: { ...StyleSheet.absoluteFill, borderRadius: radius.medium, overflow: 'hidden' },
  caption: { position: 'absolute' },
  // Like every page's (`Screen`): the page's grey with round top corners, no shadow
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: colors.background, borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
  strip: { position: 'absolute', flexDirection: 'row', gap: spacing.m },
  tile: { width: tileWidth, height: tileHeight },
  tileClip: { ...StyleSheet.absoluteFill, borderRadius: radius.small, overflow: 'hidden' },
  // The page shown: a blueberry ring (the selection's colour) 3 outside the tile, on the sheet's grey, so it reads on any photo
  tileShown: {
    position: 'absolute',
    top: -tileRing,
    left: -tileRing,
    right: -tileRing,
    bottom: -tileRing,
    borderRadius: radius.small + tileRing,
    borderWidth: 2,
    borderColor: colors.green,
  },
  button: { position: 'absolute' },
});
