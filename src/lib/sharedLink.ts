// What was shared to RecipeBuddy from another app (expo-sharing): the link in it, for the Add page to read, or images
// (Chrome's long screenshot, photos of a cookbook) for the photo import. Taken once; iOS and Android only.
import * as Crypto from 'expo-crypto';
import { File, Paths } from 'expo-file-system';
import { clearSharedPayloads, getResolvedSharedPayloadsAsync, getSharedPayloads, type SharePayload } from 'expo-sharing';
import { Platform } from 'react-native';

import { firstWebAddress, linkOrText } from './copiedLinkRules';
import { maxPhotos } from './recipeImport/photoTypes';

// The share last taken, by the value the Add page was opened with: asked twice for the same share (React may run a
// state's first value twice while developing), it answers the same, as the system's copy is cleared once taken
let last: { share: string; link: string | null; photos: boolean } | null = null;

/**
 * The web address in what was shared, or the shared text itself, read as a recipe's text; null if nothing. `share` is
 * the value of the Add page's `shared` parameter, new for every share.
 */
export function takeSharedLink(share: string): string | null {
  if (Platform.OS === 'web') return null;
  return taken(share).link;
}

/** Whether what was shared is images, for the photo import (`takeSharedPhotos`) rather than the link field. */
export function sharedPhotos(share: string): boolean {
  if (Platform.OS === 'web') return false;
  return taken(share).photos;
}

function taken(share: string): { share: string; link: string | null; photos: boolean } {
  if (last?.share === share) return last;
  let payloads: SharePayload[] = [];
  try {
    payloads = getSharedPayloads();
  } catch {
    payloads = [];
  }
  // Images stay with the system until `takeSharedPhotos` has copied them
  last = payloads.some(isImage) ? { share, link: null, photos: true } : { share, link: readShared(payloads), photos: false };
  return last;
}

const isImage = (payload: SharePayload) => payload.shareType === 'image' || (payload.mimeType ?? '').startsWith('image/');

/**
 * The shared images, copied where the app keeps them until the photo import has read them (the system's copies go once
 * taken), at most as many as the import takes, in the order shared. Empty if none could be copied.
 */
export async function takeSharedPhotos(): Promise<string[]> {
  const uris: string[] = [];
  try {
    const resolved = await getResolvedSharedPayloadsAsync();
    for (const payload of resolved) {
      if (uris.length >= maxPhotos) break;
      if (payload.contentType !== 'image' || !payload.contentUri) continue;
      try {
        const extension = (payload.contentMimeType ?? payload.mimeType ?? '').split('/')[1]?.replace('jpeg', 'jpg') || 'jpg';
        const copy = new File(Paths.cache, `shared-${Crypto.randomUUID()}.${extension}`);
        await new File(payload.contentUri).copy(copy);
        uris.push(copy.uri);
      } catch {
        // One that can't be copied is left out
      }
    }
  } catch {
    // Nothing could be read
  }
  try {
    clearSharedPayloads();
  } catch {
    // Already cleared
  }
  return uris;
}

function readShared(payloads: SharePayload[]): string | null {
  try {
    const text = payloads
      .filter((payload) => payload.shareType === 'text' || payload.shareType === 'url')
      .map((payload) => payload.value)
      .join('\n')
      .trim();
    clearSharedPayloads();
    if (!text) return null;
    // A recipe's text (from Notes, a message) stays whole, to be read as a recipe; a link with a caption is the link
    return linkOrText(text).kind === 'link' ? (firstWebAddress(text) ?? text) : text;
  } catch {
    return null;
  }
}
