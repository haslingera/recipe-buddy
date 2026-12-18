// The dish drawings: a recipe without a photo shows what it is (approved in docs/mocks/dish-drawings.html). Drawn in
// the style of the empty-state drawings (drawings.tsx): round lines, flat shapes of paprika or honey printed a little down
// and right. Each has its optical centre measured once (its lines' middle, half way towards lines and colour together), so
// every drawing sits in the middle of its box by eye. Which drawing a recipe gets: dishKind in src/lib/dishDrawing.ts.
import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { colors } from '@/theme';
import type { DishKind } from '@/lib/dishDrawing';

const PA = colors.paprika;
const HO = colors.mustard;
const INK = colors.text;

type Dish = {
  /** Flat color shapes, printed shifted: path and color. */
  fills: [string, string][];
  /** The lines. */
  lines: string;
  /** Small round shapes in place: x, y, radius, color. */
  dots?: [number, number, number, string][];
  /** The optical centre in the 64-unit box. */
  center: [number, number];
  /** How much the reduced version is enlarged, so every drawing is as big as the others in a row (its longer side the same). */
  fit: number;
};

const dishes: Record<DishKind, Dish> = {
  // Bread
  bread: {
    fills: [['M10 34c0-10 9-16 22-16s22 6 22 16v13a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4z', HO]],
    lines: 'M10 34c0-10 9-16 22-16s22 6 22 16v13a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4zM22 27l4 6M32 25l4 6M42 27l4 6',
    center: [32.63, 35.13],
    fit: 1.182,
  },
  // Cake
  cake: {
    fills: [['M16 24h32a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V28a4 4 0 0 1 4-4z', HO]],
    lines: 'M16 24h32a4 4 0 0 1 4 4v17a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V28a4 4 0 0 1 4-4zM12 33h40M12 41h40M32 14c1-3 3-4 5-4',
    dots: [[32, 18, 3.5, PA]],
    center: [32.63, 30.13],
    fit: 1.3,
  },
  // Muffins
  muffin: {
    fills: [['M16 34c0-9 7-14 16-14s16 5 16 14z', PA]],
    lines: 'M16 34c0-9 7-14 16-14s16 5 16 14zM18 34h28l-4 18H22zM26 34l1.5 18M32 34v18M38 34l-1.5 18',
    center: [32.63, 36],
    fit: 1.6,
  },
  // Cookies
  cookies: {
    fills: [
      ['M26 17a13 13 0 1 1 0 26 13 13 0 1 1 0-26z', HO],
      ['M40 29a11 11 0 1 1 0 22 11 11 0 1 1 0-22z', HO],
    ],
    lines: 'M26 17a13 13 0 1 1 0 26 13 13 0 1 1 0-26zM40 29a11 11 0 1 1 0 22 11 11 0 1 1 0-22z',
    dots: [
      [21, 26, 1.6, INK],
      [29, 24, 1.6, INK],
      [24, 34, 1.6, INK],
      [38, 37, 1.6, INK],
      [44, 43, 1.6, INK],
      [37, 45, 1.6, INK],
    ],
    center: [32.63, 34.63],
    fit: 1.368,
  },
  // Christmas baking
  star: {
    fills: [['M32 10l6 13 14 1-11 9 4 14-13-8-13 8 4-14-11-9 14-1z', HO]],
    lines: 'M32 10l6 13 14 1-11 9 4 14-13-8-13 8 4-14-11-9 14-1z',
    dots: [[32, 30, 1.8, PA]],
    center: [32.63, 29.13],
    fit: 1.3,
  },
  // Pie and tart
  pie: {
    fills: [['M10 38c2-8 12-12 22-12s20 4 22 12z', PA]],
    lines: 'M10 38c2-8 12-12 22-12s20 4 22 12M8 38h48l-4 10H12zM20 31l7 7M30 28l10 10M41 29l7 8',
    center: [32.13, 37],
    fit: 1.083,
  },
  // Pancakes
  pancakes: {
    fills: [
      ['M12 42h40a3.5 3.5 0 0 1 0 7H12a3.5 3.5 0 0 1 0-7z', HO],
      ['M11 35h40a3.5 3.5 0 0 1 0 7H11a3.5 3.5 0 0 1 0-7z', HO],
      ['M14 28h38a3.5 3.5 0 0 1 0 7H14a3.5 3.5 0 0 1 0-7z', HO],
    ],
    lines:
      'M12 42h40a3.5 3.5 0 0 1 0 7H12a3.5 3.5 0 0 1 0-7zM11 35h40a3.5 3.5 0 0 1 0 7H11a3.5 3.5 0 0 1 0-7zM14 28h38a3.5 3.5 0 0 1 0 7H14a3.5 3.5 0 0 1 0-7zM21 28c-2-4 1-7 5-6 1-4 5-5 8-3 3-2 7 0 6 3 4 0 6 4 3 6M26 25c3 1 6 1 9 0M33 15c1-2 2-3 4-3',
    dots: [[32, 18, 3, PA]],
    center: [32.13, 31.13],
    fit: 1.083,
  },
  // Pizza
  pizza: {
    fills: [
      ['M28 36L44 36A16 16 0 1 1 36 22.14z', HO],
      ['M33 32L49 32A16 16 0 0 0 41 18.14z', HO],
    ],
    lines: 'M28 36L44 36A16 16 0 1 1 36 22.14zM33 32L49 32A16 16 0 0 0 41 18.14zM40 36A12 12 0 1 1 34 25.61M45 32A12 12 0 0 0 39 21.61',
    dots: [
      [23.5, 43.8, 2.6, PA],
      [19.5, 32.9, 2.6, PA],
      [31.1, 44.5, 2.2, PA],
      [40.8, 27.5, 2.4, PA],
    ],
    center: [31.13, 35.69],
    fit: 1.405,
  },
  // Pasta
  pasta: {
    fills: [['M8 34h48a24 18 0 0 1-48 0z', PA]],
    lines: 'M8 34h48a24 18 0 0 1-48 0zM13 34c1-4 4-5 6-2s4 3 6-1 4-4 6 0 4 3 6-1 4-4 6 0 4 3 6 0 3-1 4 3M19 29c1-4 4-4 6-1s4 2 6-1 4-3 6 0',
    dots: [[34, 26, 3, HO]],
    center: [32.63, 38.56],
    fit: 1.083,
  },
  // Noodles and ramen
  noodles: {
    fills: [['M8 32h48a24 20 0 0 1-48 0z', HO]],
    lines: 'M8 32h48a24 20 0 0 1-48 0zM16 32c3-4 6 0 9-3s6 0 9-3 6 0 9-3 6 0 7 2M38 8l-6 20M48 10l-10 18',
    dots: [[24, 27, 4, PA]],
    center: [32.63, 30.63],
    fit: 1.083,
  },
  // Soup
  soup: {
    fills: [['M8 30h48a24 20 0 0 1-48 0z', PA]],
    lines: 'M8 30h48a24 20 0 0 1-48 0zM24 52h16M23 22c0-3 3-4 3-7s-2-4-2-6M32 22c0-3 3-4 3-7s-2-4-2-6M41 22c0-3 3-4 3-7s-2-4-2-6',
    center: [32.63, 30.63],
    fit: 1.083,
  },
  // Stew and bakes
  stew: {
    fills: [['M12 26h40v16a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7z', PA]],
    lines: 'M12 26h40v16a7 7 0 0 1-7 7H19a7 7 0 0 1-7-7zM14 26c2-5 9-8 18-8s16 3 18 8M29 18v-3h6v3M8 30h4M52 30h4',
    center: [32, 32.63],
    fit: 1.083,
  },
  // Anything else (the pot)
  pot: {
    fills: [['M12 24h38v18a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z', PA]],
    lines: 'M12 24h38v18a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6zM8 28h4M50 28h4M18 24v-3h26v3M28 16c0-3 2-3 2-6M36 16c0-3 2-3 2-6',
    center: [31, 29.63],
    fit: 1.13,
  },
  // Eggs in a pan
  pan: {
    fills: [['M24 18a18 18 0 1 1 0 36 18 18 0 1 1 0-36z', PA]],
    lines: 'M24 18a18 18 0 1 1 0 36 18 18 0 1 1 0-36zM41 30l16-6M11 40c2 0 3-2 5-2M31 26c2 0 3 1 5 0',
    dots: [
      [18, 33, 4, HO],
      [29, 40, 4, HO],
    ],
    center: [31.5, 36.63],
    fit: 1.02,
  },
  // Salad
  salad: {
    fills: [
      ['M9.5 41l3.5 11a4 4 0 0 0 4 3h30a4 4 0 0 0 4-3l3.5-11z', HO],
      ['M34 36a7 7 0 0 1 14 0z', PA],
    ],
    lines:
      'M30.0 36.0C32.2 29.5 25.1 21.7 19.0 24.0C16.2 29.9 23.4 37.7 30.0 36.0zM28.7 34.6L23.4 28.8M34 36a7 7 0 0 1 14 0M8 36h48v5H8zM9.5 41l3.5 11a4 4 0 0 0 4 3h30a4 4 0 0 0 4-3l3.5-11z',
    center: [32.25, 39.92],
    fit: 1.083,
  },
  // Rice
  rice: {
    fills: [['M14 32c2-8 10-12 18-12s16 4 18 12z', HO]],
    lines: 'M8 32h48a24 20 0 0 1-48 0zM14 32c2-8 10-12 18-12s16 4 18 12M44 8l-8 18M52 10l-12 17',
    center: [32, 30],
    fit: 1.083,
  },
  // Curry
  curry: {
    fills: [['M8 32h48a24 20 0 0 1-48 0z', HO]],
    lines: 'M8 32h48a24 20 0 0 1-48 0zM16 32c2-5 8-7 12-5s8-3 12 0 8 2 8 5M46 28l8-12',
    dots: [
      [24, 29, 2.5, PA],
      [36, 28, 2.5, PA],
    ],
    center: [32.63, 34.63],
    fit: 1.083,
  },
  // Burger
  burger: {
    fills: [
      ['M12 30c0-10 9-15 20-15s20 5 20 15z', HO],
      ['M12 35h40v5H12z', PA],
    ],
    lines: 'M12 30c0-10 9-15 20-15s20 5 20 15zM12 35h40v5H12zM12 44h40v3a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4zM12 31c4 3 6-1 10 2s6-2 10 1 6-2 10 1 6-1 10-2',
    center: [32.63, 33],
    fit: 1.3,
  },
  // Sandwich and toast
  sandwich: {
    fills: [['M18 52V30a10 10 0 0 1 2-19h24a10 10 0 0 1 2 19v22z', HO]],
    lines: 'M18 52V30a10 10 0 0 1 2-19h24a10 10 0 0 1 2 19v22zM23 47V28a6 6 0 0 1 0-12h18a6 6 0 0 1 0 12v19z',
    dots: [
      [29, 34, 1.4, INK],
      [35, 40, 1.4, INK],
    ],
    center: [32.63, 32.13],
    fit: 1.268,
  },
  // Tacos and wraps
  taco: {
    fills: [['M10 46a22 22 0 0 1 44 0z', HO]],
    lines: 'M10 46a22 22 0 0 1 44 0zM14 40c3-6 7-6 10-2 3-5 7-5 10-1 3-5 7-5 10 0 3-3 5-3 6 0',
    dots: [
      [24, 34, 2.5, PA],
      [38, 33, 2.5, PA],
    ],
    center: [32.63, 35.63],
    fit: 1.182,
  },
  // Fish
  fish: {
    fills: [['M10 32c8-10 22-12 34-4l10-8v24l-10-8c-12 8-26 6-34-4z', PA]],
    lines: 'M10 32c8-10 22-12 34-4l10-8v24l-10-8c-12 8-26 6-34-4zM26 25c2 4 2 10 0 14',
    dots: [[18, 30, 1.8, INK]],
    center: [32.63, 32.63],
    fit: 1.182,
  },
  // Chicken
  chicken: {
    fills: [['M24 38c-6-8-2-22 10-24s20 8 16 18-14 12-20 8z', PA]],
    lines: 'M24 38c-6-8-2-22 10-24s20 8 16 18-14 12-20 8zM24 38L14 48M14 48a3 3 0 1 0-4-2M14 48a3 3 0 1 1 2 4',
    center: [31.09, 32.92],
    fit: 1.264,
  },
  // Meat
  steak: {
    fills: [['M14 26c6-8 22-10 32-4s10 18 0 22-20 2-26-2-12-8-6-16z', PA]],
    lines: 'M14 26c6-8 22-10 32-4s10 18 0 22-20 2-26-2-12-8-6-16zM24 32c3-5 11-5 13 1s-6 8-10 4',
    center: [33.13, 32.97],
    fit: 1.239,
  },
  // Dumplings
  dumplings: {
    fills: [
      [
        'M9.0 41.0Q6.7 37.2 11.3 34.5Q11.4 30.3 17.7 29.3Q20.2 25.0 26.9 26.4Q32.0 22.9 37.1 26.4Q43.8 25.0 46.3 29.3Q52.6 30.3 52.7 34.5Q57.3 37.2 55.0 41.0C50 48 14 48 9 41z',
        HO,
      ],
    ],
    lines:
      'M9.0 41.0Q6.7 37.2 11.3 34.5Q11.4 30.3 17.7 29.3Q20.2 25.0 26.9 26.4Q32.0 22.9 37.1 26.4Q43.8 25.0 46.3 29.3Q52.6 30.3 52.7 34.5Q57.3 37.2 55.0 41.0C50 48 14 48 9 41zM11.3 34.5L15.6 35.8M17.7 29.3L21.1 32.1M26.9 26.4L28.4 30.6M37.1 26.4L35.6 30.6M46.3 29.3L42.9 32.1M52.7 34.5L48.4 35.8',
    center: [32.63, 36.07],
    fit: 1.094,
  },
  // Vegetables
  carrot: {
    fills: [['M16 48L40 22c4-4 10 0 6 6L22 52c-3 2-8 0-6-4z', PA]],
    lines: 'M16 48L40 22c4-4 10 0 6 6L22 52c-3 2-8 0-6-4zM44 22c0-6 2-10 6-12M44 22c4-4 8-6 12-4M44 22c2-6 6-8 10-8M26 40l4 2M32 34l4 2',
    center: [35.77, 32.02],
    fit: 1.215,
  },
  // Tomato and sauces
  tomato: {
    fills: [['M32 20c-12 0-20 8-20 16s8 14 20 14 20-6 20-14-8-16-20-16z', PA]],
    lines: 'M32 20c-12 0-20 8-20 16s8 14 20 14 20-6 20-14-8-16-20-16zM25 18l7 5 7-5M32 23v-9',
    center: [32.63, 32.63],
    fit: 1.3,
  },
  // Fruit
  apple: {
    fills: [['M32 22c-6-4-18-2-18 12s10 20 18 16c8 4 18-2 18-16s-12-16-18-12z', PA]],
    lines: 'M32 22c-6-4-18-2-18 12s10 20 18 16c8 4 18-2 18-16s-12-16-18-12zM32 22c0-4 2-7 5-9M35 16c4-3 9-2 10 0-4 3-8 3-10 0z',
    center: [32.63, 32.73],
    fit: 1.361,
  },
  // Lemon
  lemon: {
    fills: [['M14 34c0-10 8-18 18-18 4 0 6-2 8-4 2 4 4 4 6 6s2 6 2 10c0 10-8 18-18 18-4 0-6 2-8 4-2-4-4-4-6-6s-2-6-2-10z', HO]],
    lines: 'M14 34c0-10 8-18 18-18 4 0 6-2 8-4 2 4 4 4 6 6s2 6 2 10c0 10-8 18-18 18-4 0-6 2-8 4-2-4-4-4-6-6s-2-6-2-10zM24 26c3-3 7-4 10-4',
    center: [31.63, 31.63],
    fit: 1.368,
  },
  // Eggs
  egg: {
    fills: [['M20 36h24c0 8-5 12-12 12s-12-4-12-12z', HO]],
    lines: 'M32 12c-7 0-12 10-12 18 0 2 0 4 1 6M43 36c1-2 1-4 1-6 0-8-5-18-12-18M20 36h24c0 8-5 12-12 12s-12-4-12-12zM26 48l-2 6h16l-2-6',
    center: [32.63, 33],
    fit: 1.238,
  },
  // Cheese
  cheese: {
    fills: [['M8 46L54 20v26z', HO]],
    lines: 'M8 46L54 20v26zM8 46h46M40 40a3 3 0 1 0 6 0 3 3 0 1 0-6 0M44 30a2 2 0 1 0 4 0 2 2 0 1 0-4 0M27 46a3 3 0 0 1 6 0',
    center: [31.63, 33.63],
    fit: 1.13,
  },
  // Desserts
  dessert: {
    fills: [['M20 28h24l-2 10a10 10 0 0 1-20 0z', HO]],
    lines: 'M18 20h28l-4 18a10 10 0 0 1-20 0zM20 28h24M32 48v6M24 54h16M18 20c0-4 4-6 8-4 2-4 10-4 12 0 4-2 8 0 8 4',
    dots: [[32, 13, 3, PA]],
    center: [32.13, 32.75],
    fit: 1.268,
  },
  // Ice cream
  icecream: {
    fills: [
      ['M32 12a12 12 0 1 1 0 24 12 12 0 1 1 0-24z', PA],
      ['M22 30l10 24 10-24z', HO],
    ],
    lines: 'M20 28a12 12 0 1 1 24 0M20 28h24M22 30l10 24 10-24M27 36l9 6M37 36l-9 6',
    center: [32.63, 35.25],
    fit: 1.368,
  },
  // Hot drinks
  coffee: {
    fills: [['M14 26h30v12a12 12 0 0 1-12 12h-6a12 12 0 0 1-12-12z', HO]],
    lines: 'M14 26h30v12a12 12 0 0 1-12 12h-6a12 12 0 0 1-12-12zM44 30h4a5 5 0 0 1 0 10h-5M10 54h38M24 20c0-3 2-3 2-6M32 20c0-3 2-3 2-6',
    center: [31.5, 34],
    fit: 1.209,
  },
  // Cold drinks
  drink: {
    fills: [['M21 26h22l-2.6 26H23.6z', PA]],
    lines: 'M20 16h24l-3 36a3 3 0 0 1-3 3H26a3 3 0 0 1-3-3zM21 26h22M36 22l6-14h6',
    dots: [[22, 15, 4, HO]],
    center: [33.5, 31.5],
    fit: 1.106,
  },
  // Jars and spreads
  jar: {
    fills: [['M18 22h28v26a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5z', PA]],
    lines: 'M18 22h28v26a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5zM20 12h24v7H20zM23 32h18v10H23z',
    center: [32.63, 33.13],
    fit: 1.268,
  },
};

export type DishDrawingProps = {
  kind: DishKind;
  /** Width and height on screen. */
  size: number;
  /** Width of the lines on screen. */
  line?: number;
  /**
   * full: the drawing in its colors, the color shapes printed down-right (the recipe page). reduced: one color in two
   * strengths, as quiet as an icon: the lines in the icons' grey, the color shapes in the same grey, lighter, and exactly
   * inside the lines like a filled icon (a recipe row).
   */
  tone?: 'full' | 'reduced';
};

/** How far the color shapes sit down and right in the full drawing, in units of the box. */
const shiftUnits = 2.5;
/** The reduced version's color shapes: the lines' grey at this strength. */
const reducedTint = 0.25;

/** A dish, drawn: decoration only, so it is hidden from screen readers. */
export const DishDrawing = memo(function DishDrawing({ kind, size, line = 2.4, tone = 'full' }: DishDrawingProps) {
  const dish = dishes[kind];
  const reduced = tone === 'reduced';
  const scale = reduced ? dish.fit : 1;
  // The box is 64 units; the lines are given on screen, so they don't change with the size
  const unit = 64 / (size * scale);
  const shift = reduced ? 0 : shiftUnits;
  const [cx, cy] = dish.center;
  const ink = reduced ? colors.muted : INK;
  const tint = (color: string) => (reduced ? colors.muted : color);
  const opacity = reduced ? reducedTint : 1;
  return (
    <View aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <G transform={`translate(32 32) scale(${scale}) translate(${-cx} ${-cy})`}>
          {dish.fills.map(([d, color]) => (
            <Path key={d} d={d} fill={tint(color)} fillOpacity={opacity} transform={`translate(${shift} ${shift})`} />
          ))}
          <Path d={dish.lines} stroke={ink} strokeWidth={line * unit} strokeLinecap="round" strokeLinejoin="round" />
          {dish.dots?.map(([x, y, r, color]) => (
            <Circle key={`${x},${y}`} cx={x} cy={y} r={r} fill={color === INK ? ink : tint(color)} fillOpacity={color === INK ? 1 : opacity} />
          ))}
        </G>
      </Svg>
    </View>
  );
});
