import type { SyncStore } from '@/db/repository';

import { blobBytes } from './blobBytes';
import { shrinkPhoto } from './shrinkPhoto';
import { supabase } from './supabase';

/** The account's own photos (private to the people in a collection). */
export const accountPhotos = 'photos';

/** The most a photo may have to go to the account or into a sent link: what the server's buckets take (2 MB). */
export const maxPhotoBytes = 2 * 1024 * 1024;

/**
 * A stored photo's bytes to upload, or null if this device doesn't have it. One too big for the server (picked before
 * the phone app scaled its photos) goes up scaled down; the one stored here stays as it is, as a photo never changes
 * under its name.
 */
export async function photoToUpload(store: SyncStore, imagePath: string): Promise<Uint8Array | null> {
  const bytes = await store.photoBytes(imagePath);
  return bytes && bytes.byteLength > maxPhotoBytes ? shrinkPhoto(bytes) : bytes;
}

/**
 * Fetches a photo this device is missing (its download failed when its recipe came) from the account and keeps it.
 * False if the account doesn't have it either. Throws when that can't be told, e.g. without a connection.
 */
export async function fetchMissingPhoto(store: SyncStore, imagePath: string): Promise<boolean> {
  if (await store.hasPhoto(imagePath)) return true;
  const { data, error } = await supabase().storage.from(accountPhotos).download(imagePath);
  if (error) {
    // The storage answers 400 for a photo that isn't there, with the 404 only in its body
    const { status, statusCode } = error as { status?: number; statusCode?: string };
    if (status === 404 || statusCode === '404' || /not found/i.test(error.message)) return false;
    throw error;
  }
  await store.storePhoto(imagePath, await blobBytes(data));
  return true;
}
