// The filled sliders (Solar's "tuning-2-bold") drawn from where their knobs are: each row is a line, its knob and a line,
// and moving a knob moves the ends of the lines beside it by as much, so the gap on each side of a knob stays the same.
// At no shift it is the same drawing as `SlidersFilledIcon` (its bars are lines 1.5 wide with round ends).

/** How far the knobs slide apart at the gesture's height, in units of the 24-unit box. */
export const tuneReach = 4;

export type SlidersShape = {
  lines: { x1: number; x2: number; y: number }[];
  knobs: { cx: number; cy: number }[];
};

/** The drawing with the top knob moved by `-shift` and the bottom one by `shift`. */
export function slidersShape(shift: number): SlidersShape {
  const top = -shift;
  const bottom = shift;
  return {
    lines: [
      { x1: 1.75, x2: 8.75 + top, y: 6.9585 },
      { x1: 19.75 + top, x2: 21.75, y: 6.9585 },
      { x1: 1.75, x2: 3.75 + bottom, y: 16.9585 },
      { x1: 14.75 + bottom, x2: 21.75, y: 16.9585 },
    ],
    knobs: [
      { cx: 14.25 + top, cy: 7 },
      { cx: 9.25 + bottom, cy: 17 },
    ],
  };
}

/** The knobs' shift at a point of the gesture (`progress` 0 to 1, already eased): out and back, a quick tune. */
export function tuneShift(progress: number): number {
  return tuneReach * Math.sin(Math.PI * progress);
}

/** The knobs' radius and the bars' width, in the 24-unit box. */
export const knobRadius = 3;
export const barWidth = 1.5;
