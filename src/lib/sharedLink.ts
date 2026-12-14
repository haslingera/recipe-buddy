// What was shared to RecipeBuddy from another app (expo-sharing): the link in it, for the Add page to read. Taken once;
// iOS and Android only.
import { clearSharedPayloads, getSharedPayloads } from 'expo-sharing';
import { Platform } from 'react-native';

import { firstWebAddress } from './copiedLinkRules';

/** The first web address in what was shared, or the shared text itself (so the field says it isn't a link); null if nothing. */
export function takeSharedLink(): string | null {
  if (Platform.OS === 'web') return null;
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
