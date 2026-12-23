import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';

import { colors } from '@/theme';

import { useReduceMotion } from './Appear';
import { foldMotion, type FoldArrowProps, type FoldProps } from './foldMotion';
import { CaretDownIcon } from './icons';

export type { FoldProps };

/** react-native-web hands these on to the browser; React Native's own style types do not know them all. */
const moves = (property: string, reduce: boolean) =>
  ({
    transitionProperty: property,
    transitionDuration: reduce ? '0s' : `${foldMotion.time}ms`,
    transitionTimingFunction: `cubic-bezier(${foldMotion.curve.join(', ')})`,
  }) as unknown as ViewStyle;

/**
 * The room a row opens onto, for something folded open and shut on purpose (`ListRow expanded`): what is in it stands
 * still and is uncovered from its top. The browser moves the room itself (a grid row from none to its content's height),
 * so nothing is rendered or measured while it does; setting a height for every frame from here is what stuttered. What
 * is in a closed one stays mounted, but can't be seen, pressed or reached.
 */
export function Fold({ open, children }: FoldProps) {
  const reduce = useReduceMotion();
  return (
    <View style={[{ display: 'grid', gridTemplateRows: open ? '1fr' : '0fr' } as unknown as ViewStyle, moves('grid-template-rows', reduce)]}>
      <View style={[styles.content, { visibility: open ? 'visible' : 'hidden' } as unknown as ViewStyle, moves('visibility', reduce)]}>{children}</View>
    </View>
  );
}

/** A box whose height follows what is in it at the same pace, where that changes while it is looked at (chips that take one more line). */
export function FittingRoom({ children }: { children: ReactNode }) {
  const reduce = useReduceMotion();
  const [height, setHeight] = useState<number>();
  return (
    <View style={[styles.fitting, height !== undefined && { height: height + bleed }, moves('height', reduce)]}>
      <View onLayout={(event) => setHeight(event.nativeEvent.layout.height)}>{children}</View>
    </View>
  );
}

/** The arrow of a row that opens: down while closed, up while open, turning with its `Fold`. */
export function FoldArrow({ open, active }: FoldArrowProps) {
  const reduce = useReduceMotion();
  return (
    <View style={[{ transform: [{ rotate: open ? '180deg' : '0deg' }] }, moves('transform', reduce)]}>
      <CaretDownIcon size={20} color={active ? colors.text : colors.muted} />
    </View>
  );
}

// Clipped a little outside its content, so a chip's focus ring stays whole
const bleed = 4;
const styles = StyleSheet.create({
  fitting: { overflow: 'hidden', flexShrink: 0, marginHorizontal: -bleed, paddingHorizontal: bleed, marginBottom: -bleed },
  content: { minHeight: 0, overflow: 'hidden' },
});
