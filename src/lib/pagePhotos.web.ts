// Photos of a recipe to read (pages, cards, notes) in the browser. Unlike a cover photo they are not cropped: the whole
// page is read. The native version is pagePhotos.ts.
import { photoAspectRatio } from '@/theme';

import { coverRect, type FractionBox } from './coverRect';
import { photoPieces, type Piece } from './photoPieces';
import type { PhotoSource } from './photoPicker';

export type PagePhotosResult = { uri: string }[] | 'cancelled' | 'denied';

const maxSide = 2000;
const coverWidth = 1600;

/**
 * Opens the browser's file picker (several photos at once), or on a phone the camera, and gives the photos as blob
 * addresses. Must be called straight from a tap, or the browser blocks the picker.
 */
export function pickPagePhotos(source: PhotoSource, limit: number): Promise<PagePhotosResult> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    if (source === 'camera') input.setAttribute('capture', 'environment');
    else input.multiple = true;
    input.onchange = () => {
      const files = Array.from(input.files ?? []).filter((file) => file.type.startsWith('image/'));
      resolve(files.length ? pagePhotosFromFiles(files.slice(0, limit)) : 'cancelled');
    };
    input.oncancel = () => resolve('cancelled');
    input.click();
  });
}

/** Dropped or picked image files as photos to read. */
export function pagePhotosFromFiles(files: File[]): { uri: string }[] {
  return files.map((file) => ({ uri: URL.createObjectURL(file) }));
}

async function bitmapOf(uri: string): Promise<ImageBitmap> {
  const blob = await (await fetch(uri)).blob();
  // 'from-image' turns a phone photo the right way up, as its metadata says
  return createImageBitmap(blob, { imageOrientation: 'from-image' });
}

function canvasBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No image'))), 'image/jpeg', quality));
}

/**
 * The photo as base64 JPEGs for the server, at most 2000px on their long side: sharp enough to read, small enough to
 * send. One for most photos; a long screenshot in overlapping pieces (`photoPieces`), as its text would be too small.
 */
export async function encodePagePhoto(uri: string): Promise<{ data: string; piece: Piece }[]> {
  const bitmap = await bitmapOf(uri);
  try {
    return await Promise.all(photoPieces(bitmap.width, bitmap.height).map(async (piece) => ({ data: await encodePiece(bitmap, piece), piece })));
  } finally {
    bitmap.close();
  }
}

async function encodePiece(bitmap: ImageBitmap, piece: Piece): Promise<string> {
  const y = Math.round(piece.top * bitmap.height);
  const height = Math.round(piece.bottom * bitmap.height) - y;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.drawImage(bitmap, 0, y, bitmap.width, height, 0, 0, canvas.width, canvas.height);
  const blob = await canvasBlob(canvas, 0.8);
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}

/** The dish's part of a photo as a 4:3 cover, at most 1600px wide, like a picked cover photo. Null if it can't be made. */
export async function cropCover(uri: string, box: FractionBox): Promise<{ uri: string } | null> {
  try {
    const bitmap = await bitmapOf(uri);
    const rect = coverRect(box, bitmap.width, bitmap.height, photoAspectRatio);
    const canvas = document.createElement('canvas');
    canvas.width = Math.min(coverWidth, rect.width);
    canvas.height = Math.round(canvas.width / photoAspectRatio);
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(bitmap, rect.x, rect.y, rect.width, rect.height, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    return { uri: URL.createObjectURL(await canvasBlob(canvas, 0.85)) };
  } catch {
    return null;
  }
}
