import { floating } from '@/theme';

/**
 * How far the tabs and what floats over them move: into the tabs' place. The same for both, so the room between them stays
 * as it is all the way: with the tabs sinking further in the same time they lagged behind on the way back (the owner)
 */
export const tabsAwayDrop = floating.barHeight + floating.gap;
