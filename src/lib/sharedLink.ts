// What was shared to RecipeBuddy from another app (expo-sharing): the link in it, for the Add page to read. Taken once;
// iOS and Android only.
import { clearSharedPayloads, getSharedPayloads } from 'expo-sharing';
import { Platform } from 'react-native';

import { firstWebAddress } from './copiedLinkRules';

// The share last taken, by the value the Add page was opened with: asked twice for the same share (React may run a
// state's first value twice while developing), it answers the same, as the system's copy is cleared once taken
let last: { share: string; link: string | null } | null = null;

/**
 * The first web address in what was shared, or the shared text itself (so the field says it isn't a link); null if
 * nothing. `share` is the value of the Add page's `shared` parameter, new for every share.
 */
export function takeSharedLink(share: string): string | null {
  if (Platform.OS === 'web') return null;
  if (last?.share === share) return last.link;
  last = { share, link: readShared() };
  return last.link;
}

function readShared(): string | null {
  try {
    const text = getSharedPayloads()
      .filter((payload) => payload.shareType === 'text' || payload.shareType === 'url')
      .map((payload) => payload.value)
      .join(' ')
      .trim();
    clearSharedPayloads();
    if (!text) return null;
    return firstWebAddress(text) ?? text;
  } catch {
    return null;
  }
}
