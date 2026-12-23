// Scaling a cover photo down on iOS and Android, with expo-image-manipulator. The web version is shrinkPhoto.web.ts.
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

import { coverWidth } from './coverRect';

/**
 * The photo as a JPEG at most 1600px wide, in the cache folder. Decoded at the smaller size straight away, so a large
 * camera photo is never held in memory in full. A smaller one keeps its size.
 */
export async function scaleCover(uri: string): Promise<{ uri: string }> {
  const image = await ImageManipulator.manipulate(uri, { maxWidth: coverWidth }).renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.85 });
  return { uri: saved.uri };
}

/** A stored cover photo's bytes, scaled down like a picked one. */
export async function shrinkPhoto(bytes: Uint8Array): Promise<Uint8Array> {
  const large = new File(Paths.cache, `${Crypto.randomUUID()}.jpg`);
  let small: File | null = null;
  try {
    large.create();
    await large.write(bytes);
    small = new File((await scaleCover(large.uri)).uri);
    return await small.bytes();
  } finally {
    forget(large);
    if (small) forget(small);
  }
}

function forget(file: File) {
  try {
    if (file.exists) file.delete();
  } catch {
    // Only the cache, which the system clears
  }
}
