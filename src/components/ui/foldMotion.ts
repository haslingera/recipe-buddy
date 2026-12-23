import type { ReactNode } from 'react';

import { motion } from '@/theme';

/** How a `Fold` moves: open and shut on purpose and often, so quick, setting off at once and settling gently. */
export const foldMotion = { time: motion.back, curve: [0.2, 0, 0, 1] } as const;

export type FoldProps = {
  open: boolean;
  children: ReactNode;
};

export type FoldArrowProps = {
  open: boolean;
  /** Its row is hovered or pressed. */
  active?: boolean;
};
