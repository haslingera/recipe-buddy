import { useEffect, useState, type ReactNode } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';
import { KeyboardEvents, KeyboardStickyView } from 'react-native-keyboard-controller';

import { motion, pagePadding, spacing } from '@/theme';

import { Appear, useReduceMotion } from './Appear';
import { ChoiceChips, type ChoiceOption } from './ChoiceChips';
import { useDockedAtBottom } from './floating';
import { Scrim } from './Scrim';
import { Animated } from './animated';

type Props = {
  options: ChoiceOption[];
  /** Shown chosen (green with a check): on the list already. */
  selectedKeys?: string[];
  onSelect: (key: string) => void;
  /** Something that rises above the chips while the keyboard is up, e.g. an Undo toast. */
  above?: ReactNode;
  /** How tall it is, for the page to keep that much room at its end. */
  onHeight?: (height: number) => void;
};

/**
 * One row of chips riding on the on-screen keyboard while a line is being written (`useKeyboardKind` screen): no
 * container of its own, only the fade the tab bar has behind it, so the page shows on through. A tap on a chip leaves
 * the keyboard up. The row keeps its height while it has no chips, so nothing jumps as they come and go. On iOS it
 * rides on the keyboard frame by frame; on Android it glides to where the keyboard will end (`motion.base`), as in a
 * browser, which shrinks the page itself. Put it after the page's content; it takes the tab bar's place.
 */
export function ChipDock({ options, selectedKeys, onSelect, above, onHeight }: Props) {
  // The tab bar and the add button step aside for it
  useDockedAtBottom(true);
  const row = (
    <View pointerEvents="box-none">
      {above ? <View pointerEvents="box-none">{above}</View> : null}
      <View
        style={styles.band}
        // Only the chips' own height: what rides above them (a toast) comes and goes over the page
        onLayout={(event) => onHeight?.(event.nativeEvent.layout.height)}
        // The line keeps the focus while a chip is pressed (web: a press would otherwise move it away first, and the
        // chips would go with the keyboard before the press arrived)
        {...(Platform.OS === 'web' ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object) : {})}
      >
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <Scrim id="chipDockScrim" />
        </View>
        {/* The chips fade in as the keyboard comes (`motion.fast`); with reduced motion they just show */}
        <Appear distance={0} duration={motion.fast} style={styles.chips}>
          <ChoiceChips options={options} selectedKeys={selectedKeys} onSelect={onSelect} scroll keepKeyboard />
        </Appear>
      </View>
    </View>
  );
  if (Platform.OS === 'ios') {
    return (
      <View style={styles.overlay} pointerEvents="box-none">
        <KeyboardStickyView>{row}</KeyboardStickyView>
      </View>
    );
  }
  if (Platform.OS === 'android') return <AndroidDock>{row}</AndroidDock>;
  return <WebDock>{row}</WebDock>;
}

/**
 * Web: a phone's browser may only shrink what is visible for its keyboard (iOS Safari) and leave the page as tall as it
 * was, so the chips rise by what the keyboard covers of the page's bottom.
 */
function WebDock({ children }: { children: ReactNode }) {
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const viewport = typeof window === 'undefined' ? undefined : window.visualViewport;
    if (!viewport) return;
    const measure = () => setCovered(Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)));
    measure();
    viewport.addEventListener('resize', measure);
    viewport.addEventListener('scroll', measure);
    return () => {
      viewport.removeEventListener('resize', measure);
      viewport.removeEventListener('scroll', measure);
    };
  }, []);
  return (
    <View style={[styles.overlay, { bottom: covered }]} pointerEvents="box-none">
      {children}
    </View>
  );
}

/** Android: glides to where the keyboard will end as it starts to move, and back down as it goes. */
function AndroidDock({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const [lift] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const to = (height: number) =>
      reduce
        ? lift.setValue(height)
        : Animated.timing(lift, { toValue: height, duration: motion.base, easing: Easing.bezier(0.4, 0, 0.2, 1), useNativeDriver: true }).start();
    // Where it will end, each time: never a height kept from an earlier keyboard
    const show = KeyboardEvents.addListener('keyboardWillShow', (event) => to(event.height));
    const shown = KeyboardEvents.addListener('keyboardDidShow', (event) => to(event.height));
    const hide = KeyboardEvents.addListener('keyboardWillHide', () => to(0));
    return () => {
      show.remove();
      shown.remove();
      hide.remove();
    };
  }, [lift, reduce]);
  return (
    <View style={styles.overlay} pointerEvents="box-none">
      <Animated.View pointerEvents="box-none" style={{ transform: [{ translateY: Animated.multiply(lift, -1) }] }}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFill, justifyContent: 'flex-end' },
  band: { paddingTop: spacing.l, paddingBottom: spacing.s },
  // As far in from the sides as the page's content; the chips scroll on to the window's edges
  chips: { paddingHorizontal: pagePadding, minHeight: 36 },
});
