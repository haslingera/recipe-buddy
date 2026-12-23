import type { SyncStore } from '@/db/repository';

import { shrinkPhoto } from './shrinkPhoto';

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
