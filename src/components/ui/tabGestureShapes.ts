// The shapes the gestures of the tabs redraw while they move (`TabGestureIcon`), each from one number: how far the
// gesture is (0 to 1, running evenly over its time). At 0 and 1 each is the same drawing as its filled icon in `icons.tsx`.

/** One filled shape of a drawing, in the 24-unit box. */
export type DrawnPath = { d: string; evenOdd?: boolean };

/** A line with round ends from x1 to x2 at y, as a filled shape (`r` is half its width). */
function capsule(x1: number, x2: number, y: number, r: number): string {
  return `M${x1} ${y - r}H${x2}A${r} ${r} 0 0 1 ${x2} ${y + r}H${x1}A${r} ${r} 0 0 1 ${x1} ${y - r}Z`;
}

function circle(cx: number, cy: number, r: number): string {
  return `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}Z`;
}

/**
 * The one rhythm of every tab's gesture: out and back over its time (`progress` 0 to 1, running evenly), from 0 up to 1
 * and down to 0 again. It moves from the first frame (a gesture that starts slowly read as late) and lands softly; its
 * height comes at about 30% of the time.
 */
export function gestureBump(progress: number): number {
  const at = Math.min(1, Math.max(0, progress));
  return Math.sin(Math.PI * (1 - (1 - at) * (1 - at)));
}

/** `gestureBump` as points for `interpolate` (which runs on the native driver, where a function can't). */
export const bumpInput = Array.from({ length: 21 }, (_, index) => index / 20);
export const bumpOutput = bumpInput.map(gestureBump);

// The filled book (Solar's "book-bold"): its cover with the two lines cut out, and the strip of pages under it
const cover = 'M6.27103 2.11151C5.46135 2.21816 5.03258 2.41324 4.72718 2.71244C4.42179 3.01165 4.22268 3.43172 4.11382 4.225C4.00176 5.04159 4 6.12387 4 7.67568V16.2442C4.38867 15.9781 4.82674 15.7756 5.29899 15.6517C5.82716 15.513 6.44305 15.5132 7.34563 15.5135L20 15.5135V7.67568C20 6.12387 19.9982 5.04159 19.8862 4.22499C19.7773 3.43172 19.5782 3.01165 19.2728 2.71244C18.9674 2.41324 18.5387 2.21816 17.729 2.11151C16.8955 2.00172 15.7908 2 14.2069 2H9.7931C8.2092 2 7.10452 2.00172 6.27103 2.11151Z';
const pages = 'M7.47341 17.1351H8.68965H13.1034H19.9991C19.9956 18.2657 19.9776 19.1088 19.8862 19.775C19.7773 20.5683 19.5782 20.9884 19.2728 21.2876C18.9674 21.5868 18.5387 21.7818 17.729 21.8885C16.8955 21.9983 15.7908 22 14.2069 22H9.7931C8.2092 22 7.10452 21.9983 6.27103 21.8885C5.46135 21.7818 5.03258 21.5868 4.72718 21.2876C4.42179 20.9884 4.22268 20.5683 4.11382 19.775C4.07259 19.4746 4.0463 19.1382 4.02952 18.7558C4.30088 18.0044 4.93365 17.4264 5.72738 17.218C6.01657 17.1421 6.39395 17.1351 7.47341 17.1351Z';
const lineStart = 7.5862;
const lineRadius = 0.8276;
const firstLine = { end: 16.4138, y: 6.5946 };
const secondLine = { end: 13.1034, y: 10.3784 };

/** How far behind the first line the second one starts, as a share of the gesture. */
const secondLineAfter = 0.15;

/**
 * The book's lines written again: each is pulled back towards a dot at its start and written out again from the left,
 * the second a little after the first.
 */
export function bookWritten(progress: number): DrawnPath[] {
  const end = (full: number, t: number) => full - (full - lineStart) * gestureBump(t);
  return [
    {
      d:
        cover +
        capsule(lineStart, end(firstLine.end, progress / (1 - secondLineAfter)), firstLine.y, lineRadius) +
        capsule(lineStart, end(secondLine.end, (progress - secondLineAfter) / (1 - secondLineAfter)), secondLine.y, lineRadius),
      evenOdd: true,
    },
    { d: pages },
  ];
}

/** How far the sliders' knobs slide apart at the gesture's middle, in the 24-unit box. */
const tuneReach = 3;
const bar = 0.75;
const knob = 3;

/**
 * The filled sliders (Solar's "tuning-2-bold") with their knobs slid apart and back: each row is a bar, its knob and a
 * bar, and the bars' ends move with the knob, so the gap on each side of a knob stays the same.
 */
export function slidersTuned(progress: number): DrawnPath[] {
  const shift = tuneReach * gestureBump(progress);
  const top = -shift;
  const bottom = shift;
  return [
    {
      d:
        capsule(1.75, 8.75 + top, 6.9585, bar) +
        circle(14.25 + top, 7, knob) +
        capsule(19.75 + top, 21.75, 6.9585, bar) +
        capsule(1.75, 3.75 + bottom, 16.9585, bar) +
        circle(9.25 + bottom, 17, knob) +
        capsule(14.75 + bottom, 21.75, 16.9585, bar),
    },
  ];
}
