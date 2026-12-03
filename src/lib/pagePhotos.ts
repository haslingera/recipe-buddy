// Photos of a recipe to read (pages, cards, notes) on iOS and Android. Unlike a cover photo they are not cropped in the
// picker: the whole page is read. Scaling and cutting out the cover use expo-image-manipulator. The web version is
// pagePhotos.web.ts.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'react-native';

import { photoAspectRatio } from '@/theme';

import { coverRect, type FractionBox } from './coverRect';
import { photoPieces, type Piece } from './photoPieces';
import type { PhotoSource } from './photoPicker';

export type PagePhotosResult = { uri: string }[] | 'cancelled' | 'denied';

const maxSide = 2000;
const coverWidth = 1600;

export async function pickPagePhotos(source: PhotoSource, limit: number): Promise<PagePhotosResult> {
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
    result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.9 });
  } else {
    // Choosing from the library goes through the system picker and needs no permission
    result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: limit,
      orderedSelection: true,
      quality: 0.9,
    });
  }
  return result.canceled ? 'cancelled' : result.assets.slice(0, limit).map((asset) => ({ uri: asset.uri }));
}

/** Files are only dropped in a browser; this exists so both versions share one interface. */
export function pagePhotosFromFiles(_files: File[]): { uri: string }[] {
  return [];
}

/**
 * The photo as base64 JPEGs for the server, at most 2000px on their long side: sharp enough to read, small enough to
 * send. One for most photos; a long screenshot in overlapping pieces (`photoPieces`), as its text would be too small.
 */
export async function encodePagePhoto(uri: string): Promise<{ data: string; piece: Piece }[]> {
  const { width, height } = await Image.getSize(uri);
  const pieces = photoPieces(width, height);
  if (pieces.length === 1) {
    // Decoded at the smaller size straight away, so a large camera photo is never held in memory in full
    const image = await ImageManipulator.manipulate(uri, { maxWidth: maxSide, maxHeight: maxSide }).renderAsync();
    return [{ data: await base64Of(image), piece: pieces[0] }];
  }
  return Promise.all(
    pieces.map(async (piece) => {
      const originY = Math.round(piece.top * height);
      const context = ImageManipulator.manipulate(uri).crop({ originX: 0, originY, width, height: Math.round(piece.bottom * height) - originY });
      const side = Math.max(width, (piece.bottom - piece.top) * height);
      if (side > maxSide) context.resize({ width: Math.round((width * maxSide) / side), height: null });
      return { data: await base64Of(await context.renderAsync()), piece };
    }),
  );
}

async function base64Of(image: Awaited<ReturnType<ReturnType<typeof ImageManipulator.manipulate>['renderAsync']>>): Promise<string> {
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
  if (!saved.base64) throw new Error('No image data');
  return saved.base64;
}

/** The dish's part of a photo as a 4:3 cover, at most 1600px wide, like a picked cover photo. Null if it can't be made. */
export async function cropCover(uri: string, box: FractionBox): Promise<{ uri: string } | null> {
  try {
    const whole = await ImageManipulator.manipulate(uri).renderAsync();
    const rect = coverRect(box, whole.width, whole.height, photoAspectRatio);
    const context = ImageManipulator.manipulate(whole).crop({ originX: rect.x, originY: rect.y, width: rect.width, height: rect.height });
    if (rect.width > coverWidth) context.resize({ width: coverWidth, height: null });
    const cover = await (await context.renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
    return { uri: cover.uri };
  } catch {
    return null;
  }
}
