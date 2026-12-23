import type { ComponentProps } from 'react';
import type { View } from 'react-native';

import type { Animated } from './animated';

/** The side a card leaves to or comes back from: the side of the answer (`AnswerDock`). */
export type CardSide = 'left' | 'right';

/** How far a card slides while it fades, and how far down the next one starts. */
export const cardSlide = 96;
export const cardRise = 12;

export type CardMotion = {
  /** For the moving view. */
  ref?: ComponentProps<typeof View>['ref'];
  style: ComponentProps<typeof Animated.View>['style'];
  /** Brings the card in: up in its place, or from a side. Before it is painted (a layout effect). */
  enter: (from: 'below' | CardSide) => void;
  /** Slides it off to a side; resolves once it is gone. */
  leave: (side: CardSide) => Promise<void>;
  /** Out of sight at once. */
  hide: () => void;
};
