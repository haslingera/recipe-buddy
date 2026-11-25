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
