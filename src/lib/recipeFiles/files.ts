// Files in and out of the app on iOS and Android: the system's document picker for an import, and the share sheet for
// an export (Files, Drive, AirDrop). The web version is files.web.ts.
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import { File as StoredFile, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { cropCover } from '../pagePhotos';

export type PickedFile = { name: string; bytes: Uint8Array };

/** Lets the person choose a file and reads it. */
export async function pickRecipeFile(): Promise<PickedFile | 'cancelled'> {
  const result = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true, multiple: false });
  const asset = result.canceled ? null : result.assets[0];
  if (!asset) return 'cancelled';
  const file = new StoredFile(asset.uri);
  const bytes = await file.bytes();
  forget(file);
  return { name: asset.name, bytes };
}

/** Only the web takes dropped files. */
export async function readDroppedFile(_file: File): Promise<PickedFile> {
  throw new Error('Files are only dropped on the web');
}

/** Hands the export to the share sheet, where the person chooses where it goes. */
export async function saveExport(name: string, bytes: Uint8Array): Promise<'saved' | 'shared'> {
  const file = new StoredFile(Paths.cache, name);
  if (file.exists) file.delete();
  file.create();
  await file.write(bytes);
  await Sharing.shareAsync(file.uri, { mimeType: 'application/zip', UTI: 'public.zip-archive', dialogTitle: name });
  return 'shared';
}

/** A photo from a file as a 4:3 cover, cropped from its middle like a picked one. Null if it isn't a picture. */
export async function coverFromBytes(bytes: Uint8Array): Promise<{ uri: string } | null> {
  const file = new StoredFile(Paths.cache, `${Crypto.randomUUID()}.jpg`);
  try {
    file.create();
    await file.write(bytes);
    return await cropCover(file.uri, { top: 0, left: 0, bottom: 1, right: 1 });
  } catch {
    return null;
  } finally {
    forget(file);
  }
}

/** Done with a cover from `coverFromBytes` once it is stored. */
export function releaseCover(cover: { uri: string }) {
  forget(new StoredFile(cover.uri));
}

function forget(file: StoredFile) {
  try {
    if (file.exists) file.delete();
  } catch {
    // Only the cache, which the system clears
  }
}
