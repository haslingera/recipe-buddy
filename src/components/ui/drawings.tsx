// The app's own drawings, for its empty states: drawn for RecipeBuddy in the style of the Solar icons (round lines),
// with one or two flat shapes of paprika or honey set a little down and right of the line, like a two-color print.
// Approved in docs/mocks/empty-states.html. Import drawings from here only.
import type { ReactNode } from 'react';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { colors } from '@/theme';

export type DrawingProps = { size?: number };
export type Drawing = (props: DrawingProps) => ReactNode;

/** How a drawing is shown in an empty state. */
export const drawingSize = 96;
/** Width of the lines on screen, the same at every size (the box is 64 units). */
const linePx = 2.4;
/** How far the flat color shapes sit down and right of the lines, in units of the box. */
const shift = 2.5;

const PA = colors.paprika;
const HO = colors.mustard;
const INK = colors.text;

type Part = {
  /** Flat color shapes, drawn shifted: path and color. */
  fills?: [string, string][];
  /** The lines, in the text color. */
  lines?: string;
  /** Small round shapes drawn in place: x, y, radius, color. */
  dots?: [number, number, number, string][];
  /** Lines over the dots, in a color of their own. */
  over?: [string, string];
  /** Turns the part around a point: degrees, x, y. */
  rotate?: [number, number, number];
};

function drawing(parts: Part[]): Drawing {
  return function AppDrawing({ size = drawingSize }: DrawingProps) {
    const strokeWidth = (linePx * 64) / size;
    return (
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        {parts.map((part, index) => (
          <G key={index}>
            {/* The color is shifted straight down and right on the page, also where the part is turned */}
            {part.fills?.map(([d, fill]) => (
              <Path key={d} d={d} fill={fill} transform={`translate(${shift} ${shift})${part.rotate ? ` rotate(${part.rotate.join(' ')})` : ''}`} />
            ))}
            <G transform={part.rotate ? `rotate(${part.rotate.join(' ')})` : undefined}>
            {part.lines ? (
              <Path d={part.lines} stroke={INK} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
            ) : null}
            {part.dots?.map(([cx, cy, r, fill]) => <Circle key={`${cx},${cy}`} cx={cx} cy={cy} r={r} fill={fill} />)}
            {part.over ? (
              <Path d={part.over[0]} stroke={part.over[1]} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
            ) : null}
            </G>
          </G>
        ))}
      </Svg>
    );
  };
}

/** The app's chef hat with its face: no recipes yet. Also the app icon (`scripts/icons.mjs`) and `ChefHatFaceIcon`: keep them in step. */
export const ChefHatDrawing = drawing([
  {
    fills: [['M20 46V38a10 10 0 0 1-2-19 14 14 0 0 1 28 0 10 10 0 0 1-2 19v8z', HO]],
    lines: 'M20 46V38a10 10 0 0 1-2-19 14 14 0 0 1 28 0 10 10 0 0 1-2 19v8zM20 40h24M27 30a1.6 1.6 0 0 1 3 0M34 30a1.6 1.6 0 0 1 3 0M29 34c2 2 4 2 6 0',
  },
]);

/** Cookbooks standing on a shelf: no cookbooks yet. */
export const BooksDrawing = drawing([
  {
    fills: [
      ['M12 20h9v32h-9z', PA],
      ['M23 16h9v36h-9z', HO],
    ],
    lines: 'M12 20h9v32h-9zM23 16h9v36h-9zM34 22h9v30h-9zM46 52l6-28 7 2-6 28zM12 26h9M23 22h9M34 28h9M8 52h44',
  },
]);

/** An open book with a ribbon: a cookbook with nothing in it. */
export const OpenBookDrawing = drawing([
  {
    fills: [
      ['M8 20c8-3 16-3 24 2v30c-8-5-16-5-24-2z', HO],
      ['M56 20c-8-3-16-3-24 2v30c8-5 16-5 24-2z', HO],
    ],
    lines: 'M8 20c8-3 16-3 24 2v30c-8-5-16-5-24-2zM56 20c-8-3-16-3-24 2v30c8-5 16-5 24-2zM40 21v14l3-3 3 3V20',
  },
]);

/** A basket: nothing on the grocery list. */
export const BasketDrawing = drawing([
  {
    fills: [['M10 28h44l-5 22a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3z', HO]],
    lines: 'M10 28h44l-5 22a4 4 0 0 1-4 3H19a4 4 0 0 1-4-3zM20 28c0-10 5-16 12-16s12 6 12 16M24 34l2 12M32 34v12M40 34l-2 12',
    dots: [[24, 24, 3.5, PA]],
  },
]);

/** A shopping note and a pencil: no grocery suggestions remembered yet. */
export const NoteDrawing = drawing([
  {
    fills: [['M16 12h26l8 8v32H16z', HO]],
    lines: 'M16 12h26l8 8v32H16zM42 12v8h8M22 28h20M22 36h20M22 44h10M44 44l10-10 3 3-10 10-4 1z',
  },
]);

/** A recipe card in an envelope: nothing sent yet. */
export const EnvelopeDrawing = drawing([
  {
    fills: [['M10 28h44v24H10z', PA]],
    lines: 'M18 30V12h28v18M23 18h18M23 24h12M10 28h44v24H10zM10 28l22 14 22-14',
  },
]);

/** An open, empty envelope: a sent link that no longer opens a recipe. */
export const EmptyEnvelopeDrawing = drawing([
  {
    fills: [['M10 30h44v22H10z', PA]],
    lines: 'M10 30h44v22H10zM10 30l22-16 22 16M10 30l22 13 22-13M28 8l2 3M36 8l-2 3M32 5v4',
  },
]);

/** A torn invitation card: an invite that no longer works. */
export const TornCardDrawing = drawing([
  {
    fills: [['M14 14h36v30l-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3z', HO]],
    lines: 'M14 14h36v30l-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3-4 3-4-3zM20 22h16M20 28h24M20 34h10M44 50l4 4M50 48l2 6',
  },
]);

/** Two mugs raised to each other: you're in already. */
export const MugsDrawing = drawing([
  {
    rotate: [12, 19, 36],
    fills: [['M10 26h18v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z', PA]],
    lines: 'M10 26h18v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6zM10 30H7a4 4 0 0 0 0 8h3',
  },
  {
    rotate: [-12, 45, 36],
    fills: [['M36 26h18v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6z', HO]],
    lines: 'M36 26h18v16a6 6 0 0 1-6 6h-6a6 6 0 0 1-6-6zM54 30h3a4 4 0 0 1 0 8h-3',
  },
  { lines: 'M28 14l2 4M32 12v5M36 14l-2 4' },
]);

/** A stack of recipe cards with a check: recipes imported from a file. */
export const CardsDoneDrawing = drawing([
  {
    fills: [['M14 22h32v26H14z', PA]],
    lines: 'M20 16h32v26M17 19h32v26M14 22h32v26H14zM20 30h20M20 36h14',
    // The tick sits on honey: paprika is never on a tick
    dots: [[46, 46, 8, HO]],
    over: ['M42 46l3 3 5-6', colors.surface],
  },
]);

/** An empty plate between a fork and a knife: a recipe or cookbook that no longer exists. */
export const EmptyPlateDrawing = drawing([
  {
    fills: [['M32 18a16 16 0 1 1 0 32 16 16 0 1 1 0-32z', HO]],
    lines: 'M32 18a16 16 0 1 1 0 32 16 16 0 1 1 0-32zM32 24a10 10 0 1 1 0 20 10 10 0 1 1 0-20zM10 16v10a3 3 0 0 0 6 0V16M13 16v34M54 16c-4 5-4 12 0 16v18',
  },
]);

/** An empty plate under a magnifier: a search that finds nothing. */
export const SearchPlateDrawing = drawing([
  {
    fills: [['M28 18a18 18 0 1 1 0 36 18 18 0 1 1 0-36z', HO]],
    lines: 'M28 18a18 18 0 1 1 0 36 18 18 0 1 1 0-36zM28 25a11 11 0 1 1 0 22 11 11 0 1 1 0-22zM44 14a8 8 0 1 1 0 16 8 8 0 1 1 0-16zM50 28l6 6',
  },
]);

/** A pot with its lid knocked askew: something couldn't be loaded. */
export const SpillDrawing = drawing([
  {
    fills: [['M12 26h34v16a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6z', PA]],
    lines: 'M12 26h34v16a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6zM8 30h4M46 30h4M14 22l30-8M27 16l-1-3h5l1 2',
  },
]);

/** Every drawing, for the catalog. */
export const allDrawings: Record<string, Drawing> = {
  ChefHatDrawing,
  BooksDrawing,
  OpenBookDrawing,
  BasketDrawing,
  NoteDrawing,
  EnvelopeDrawing,
  EmptyEnvelopeDrawing,
  TornCardDrawing,
  MugsDrawing,
  CardsDoneDrawing,
  EmptyPlateDrawing,
  SearchPlateDrawing,
  SpillDrawing,
};
