// The link a person copied, for the Add page's link field (docs/features/import.md, "A link you copied").
// Android hands the app the clipboard while it is in front (and shows its own note that the app pasted); iOS only says
// whether a link is there, and gives it when its own Paste button is pressed; the web would have to ask for permission,
// so it is left out there.
import * as Clipboard from 'expo-clipboard';
import { useEffect, useEffectEvent, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { linkToOffer } from './copiedLinkRules';

const usedKey = 'copiedLinkUsed';

/** The link last cleared from the field or imported: it isn't put in again. */
export function usedLink(): string | null {
  try {
    return localStorage.getItem(usedKey);
  } catch {
    return null;
  }
}

export function setUsedLink(address: string) {
  try {
    localStorage.setItem(usedKey, address.trim());
  } catch {
    // Storage unavailable: it may be offered once more
  }
}

/**
 * Looks at the clipboard as the page opens and whenever the app comes back to the front; off when `enabled` is false.
 * On Android `onLink` gets a link worth importing; on iOS, where the app only learns that a link is there, the answer
 * says whether to offer the system's Paste button.
 */
export function useCopiedLink(enabled: boolean, wanted: () => boolean, onLink: (link: string) => void): { canPaste: boolean } {
  const [canPaste, setCanPaste] = useState(false);
  const found = useEffectEvent(onLink);
  // Read when it is time: a field that already holds something has no use for it (and Android would show its note)
  const isWanted = useEffectEvent(wanted);

  useEffect(() => {
    if (!enabled || Platform.OS === 'web') return;
    let live = true;

    async function look() {
      if (!isWanted()) return;
      try {
        if (Platform.OS === 'ios') {
          const has = Clipboard.isPasteButtonAvailable && (await Clipboard.hasUrlAsync());
          if (live) setCanPaste(has);
          return;
        }
        const link = linkToOffer(await Clipboard.getStringAsync(), usedLink());
        if (live && link) found(link);
      } catch {
        // No clipboard to read: nothing is offered
      }
    }

    void look();
    let again: ReturnType<typeof setTimeout> | undefined;
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void look();
      // Android hands over the clipboard only once the window has focus, which can come a moment after "active"
      if (Platform.OS === 'android') {
        clearTimeout(again);
        again = setTimeout(() => void look(), 400);
      }
    });
    return () => {
      live = false;
      clearTimeout(again);
      appState.remove();
    };
  }, [enabled]);

  return { canPaste };
}
