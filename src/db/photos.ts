import * as Crypto from 'expo-crypto';
import { Directory, File, Paths } from 'expo-file-system';

import type { PhotoFile } from './repository';

// Cover photos on iOS and Android: JPEG files in the app's documents folder. `imagePath` is only the file name,
// because the folder's full path can change when the app is updated.

function folder() {
  return new Directory(Paths.document, 'photos');
}

export async function savePhoto(photo: PhotoFile): Promise<string> {
  const directory = folder();
  directory.create({ intermediates: true, idempotent: true });
  const name = `${Crypto.randomUUID()}.jpg`;
  await new File(photo.uri).copy(new File(directory, name));
  return name;
}

export function photoUrl(imagePath: string): string | null {
  const file = new File(folder(), imagePath);
  return file.exists ? file.uri : null;
}

export function removePhoto(imagePath: string | null) {
  if (!imagePath) return;
  try {
    const file = new File(folder(), imagePath);
    if (file.exists) file.delete();
  } catch {
    // A photo that cannot be deleted is only wasted space
  }
}

export async function photoBytes(imagePath: string): Promise<Uint8Array | null> {
  const file = new File(folder(), imagePath);
  return file.exists ? await file.bytes() : null;
}

export function hasPhoto(imagePath: string): boolean {
  return new File(folder(), imagePath).exists;
}

/** Stores a photo downloaded from the account under the name it has there. */
export async function storePhoto(imagePath: string, bytes: Uint8Array) {
  const directory = folder();
  directory.create({ intermediates: true, idempotent: true });
  const file = new File(directory, imagePath);
  if (!file.exists) file.create();
  await file.write(bytes);
}
