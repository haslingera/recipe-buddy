// The part of a photo that becomes the cover when a recipe is read from a photo: the dish's box, widened or heightened to
// the cover's shape (4:3) around its middle and kept inside the photo. Pure, so it is tested with `npm test`.

/** The widest a cover photo is stored, however it came. */
export const coverWidth = 1600;

/** A box in fractions of the photo (0 to 1). */
export type FractionBox = { top: number; left: number; bottom: number; right: number };
export type Rect = { x: number; y: number; width: number; height: number };

/** The rectangle in pixels of a `width` × `height` photo to cut out for a cover of `ratio` (width / height). */
export function coverRect(box: FractionBox, width: number, height: number, ratio: number): Rect {
  const centerX = ((box.left + box.right) / 2) * width;
  const centerY = ((box.top + box.bottom) / 2) * height;
  let w = (box.right - box.left) * width;
  let h = (box.bottom - box.top) * height;
  // Grow the short side to the cover's shape, so all of the dish stays in
  if (w / h > ratio) h = w / ratio;
  else w = h * ratio;
  // Larger than the photo: shrink to fit, keeping the shape
  const fit = Math.min(1, width / w, height / h);
  w *= fit;
  h *= fit;
  const x = Math.min(Math.max(0, centerX - w / 2), width - w);
  const y = Math.min(Math.max(0, centerY - h / 2), height - h);
  return { x: Math.round(x), y: Math.round(y), width: Math.max(1, Math.round(Math.min(w, width - Math.round(x)))), height: Math.max(1, Math.round(Math.min(h, height - Math.round(y)))) };
}
