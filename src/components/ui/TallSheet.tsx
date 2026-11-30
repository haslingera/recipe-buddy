import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Animated, Easing, Modal, PanResponder, Platform, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, motion, pagePadding, pageWidth, radius, shadow, spacing } from '@/theme';

import { useReduceMotion } from './Appear';
import { IconButton } from './IconButton';
import { XIcon } from './icons';
import { Text } from './Text';
import { useCompact } from './useCompact';

type Props = {
  title: string;
  /** Accessible name of the close button. */
  closeLabel: string;
  /** Called once the sheet has slid out of view. */
  onClose: () => void;
  /** Buttons in the header, before the close button. */
  actions?: ReactNode;
  /** The content, laid out below the header. `close` slides the sheet out, as the X does. */
  children: (close: () => void) => ReactNode;
};

/** The room at the sides of the content from 640px, where the sheet is wider than a page's content by this much. */
const widePadding = 40;
/** How much of the screen under the sheet stays in view above it. */
const peek = { compact: 12, wide: 32 };
/** Pulling the header this far down, or flicking it this fast, closes the sheet. */
const closeAfter = { distance: 120, velocity: 0.8 };
const useNativeDriver = Platform.OS !== 'web';

/**
 * A sheet nearly as tall as the screen, for a task of its own over the page it belongs to. It slides up from the bottom
 * and back down. Only its X, the system's back gesture (Escape on the web) or pulling its header down close it: a tap
 * beside it does nothing, so a stray one can't end the task.
 */
export function TallSheet({ title, closeLabel, onClose, actions, children }: Props) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const compact = useCompact();
  const reduce = useReduceMotion();
  const [shown] = useState(() => new Animated.Value(reduce ? 1 : 0));
  const [drag] = useState(() => new Animated.Value(0));
  const [closing, setClosing] = useState(false);

  const slide = useCallback(
    (value: Animated.Value, toValue: number, done?: () => void) => {
      if (reduce) {
        value.setValue(toValue);
        done?.();
        return;
      }
      // `done` only once it has arrived, not when another animation takes over
      Animated.timing(value, { toValue, duration: motion.base, easing: Easing.out(Easing.cubic), useNativeDriver }).start(
        ({ finished }) => finished && done?.(),
      );
    },
    [reduce],
  );

  useEffect(() => slide(shown, closing ? 0 : 1, closing ? onClose : undefined), [closing, onClose, shown, slide]);

  const close = useCallback(() => setClosing(true), []);

  // The handle and the header can be pulled down. A tap on a button in the header still reaches it
  const pull = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > 6 && dy > Math.abs(dx),
        onPanResponderMove: (_, { dy }) => drag.setValue(Math.max(0, dy)),
        onPanResponderRelease: (_, { dy, vy }) => {
          if (dy > closeAfter.distance || vy > closeAfter.velocity) close();
          else slide(drag, 0);
        },
        onPanResponderTerminate: () => slide(drag, 0),
      }),
    [close, drag, slide],
  );

  const translateY = Animated.add(shown.interpolate({ inputRange: [0, 1], outputRange: [height, 0] }), drag);
  const side = compact ? pagePadding : widePadding;

  return (
    <Modal visible transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={close}>
      <View style={[styles.container, { paddingTop: insets.top + (compact ? peek.compact : peek.wide) }]}>
        <Animated.View style={[styles.backdrop, { opacity: shown }]} />
        <Animated.View style={[styles.panel, { paddingBottom: insets.bottom, transform: [{ translateY }] }]}>
          <View {...pull.panHandlers} style={styles.top}>
            <View style={styles.handle} />
            <View style={[styles.header, { paddingStart: side, paddingEnd: side - (IconButton.size - IconButton.iconSize) / 2 }]}>
              <Text variant="barTitle" numberOfLines={1} accessibilityRole="header" style={styles.title}>
                {title}
              </Text>
              {actions}
              <IconButton icon={XIcon} label={closeLabel} onPress={close} />
            </View>
          </View>
          {children(close)}
        </Animated.View>
      </View>
    </Modal>
  );
}

/** The room at the sides of a tall sheet's content, so it lines up with the sheet's title. */
export function useTallSheetPadding(): number {
  return useCompact() ? pagePadding : widePadding;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  panel: {
    flex: 1,
    width: '100%',
    maxWidth: pageWidth + 2 * widePadding,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.large,
    borderTopRightRadius: radius.large,
    ...shadow.raised,
  },
  // Pulling with a mouse must not select the title instead. userSelect is missing from the view style types
  top: { userSelect: 'none' } as object,
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    marginTop: spacing.s,
    borderRadius: radius.pill,
    backgroundColor: colors.borderStrong,
  },
  header: { flexDirection: 'row', alignItems: 'center' },
  title: { flex: 1 },
});
