/** What breathes (`Breathing`): from one opacity to another and back, `half` ms each way. */
export const breaths = {
  /** The halo round a timer that is up. */
  halo: { from: 0, to: 1, half: 600 },
  /** Lines standing in for text that is on its way. */
  waiting: { from: 1, to: 0.45, half: 700 },
} as const;

export type Breath = keyof typeof breaths;
