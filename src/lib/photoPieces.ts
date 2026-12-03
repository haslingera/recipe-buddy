// A long screenshot (a whole recipe page scrolled down) is cut into a few overlapping pieces before it is read: scaled
// down whole, its text would be too small for the model to read. Pure, so it is tested with `npm test`.

/** Rows of a photo, in fractions of its height (0 to 1). */
export type Piece = { top: number; bottom: number };

/** A piece may be this much taller than wide before the photo is cut. Most phone screenshots stay whole. */
const tallest = 2.4;
/** The shape pieces are cut to (height / width), and how much neighbours overlap, so no line is cut in half. */
const pieceShape = 1.5;
const overlap = 0.08;
/** At most this many pieces per photo; a longer one gets taller pieces. */
export const maxPieces = 4;

/** The pieces a `width` × `height` photo is read in: the whole photo, or overlapping strips from top to bottom. */
export function photoPieces(width: number, height: number): Piece[] {
  if (width <= 0 || height <= width * tallest) return [{ top: 0, bottom: 1 }];
  const count = Math.min(maxPieces, Math.ceil(height / (width * pieceShape)));
  // Each piece is 1/count of the height plus the overlap, spread evenly from the top to the bottom
  const size = Math.min(1, 1 / count + overlap);
  const stride = (1 - size) / (count - 1);
  return Array.from({ length: count }, (_, index) => {
    const top = index * stride;
    return { top, bottom: index === count - 1 ? 1 : top + size };
  });
}

/** A box in fractions of a piece, as fractions of the whole photo. */
export function boxInPhoto<Box extends { top: number; bottom: number }>(piece: Piece, box: Box): Box {
  const height = piece.bottom - piece.top;
  return { ...box, top: piece.top + box.top * height, bottom: piece.top + box.bottom * height };
}
