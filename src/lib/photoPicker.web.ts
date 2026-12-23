import { photoAspectRatio } from '@/theme';

import { coverWidth } from './coverRect';

export type PhotoSource = 'camera' | 'library';
export type PickResult = { uri: string } | 'cancelled' | 'denied';

/** A browser can only ask the camera app directly on a device where a finger is the main way of pointing (a phone). */
export const canTakePhoto = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;

/**
 * Opens the browser's file picker (or on a phone, the camera) and returns the photo cropped to 4:3 from the center and
 * scaled to at most 1600px wide, as a JPEG at a blob address. Must be called straight from a tap, or the browser
 * blocks the picker.
 */
export function pickPhoto(source: PhotoSource): Promise<PickResult> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') input.setAttribute('capture', 'environment');
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) resolve('cancelled');
      else coverFrom(file).then((uri) => resolve({ uri }), reject);
    };
    input.oncancel = () => resolve('cancelled');
    input.click();
  });
}

/** A dropped image file, cropped and scaled like a picked one. */
export async function photoFromFile(file: File): Promise<{ uri: string }> {
  return { uri: await coverFrom(file) };
}

async function coverFrom(file: File): Promise<string> {
  // 'from-image' turns a phone photo the right way up, as its metadata says
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  let sourceWidth = bitmap.width;
  let sourceHeight = bitmap.height;
  if (sourceWidth / sourceHeight > photoAspectRatio) sourceWidth = sourceHeight * photoAspectRatio;
  else sourceHeight = sourceWidth / photoAspectRatio;

  const width = Math.min(coverWidth, Math.round(sourceWidth));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = Math.round(width / photoAspectRatio);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.drawImage(
    bitmap,
    (bitmap.width - sourceWidth) / 2,
    (bitmap.height - sourceHeight) / 2,
    sourceWidth,
    sourceHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  bitmap.close();

  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.85));
  if (!blob) throw new Error('No image');
  return URL.createObjectURL(blob);
}
