import { useEffect, useLayoutEffect, useRef } from 'react';
import { Platform } from 'react-native';

import { useHasTouch } from './interaction';

/**
 * ⌘/Ctrl+Enter does what a page's main button does, from anywhere on it. Returns the key as the button shows it (its
 * `hint`), or undefined where there is a touch screen. `submit` returning false says the key wasn't for it (its page isn't in front).
 */
export function useSubmitKey(submit: () => unknown): string | undefined {
  const hasTouch = useHasTouch();
  const latest = useRef(submit);
  useLayoutEffect(() => {
    latest.current = submit;
  });
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
        if (latest.current() !== false) event.preventDefault();
      }
    }
    // Capture phase: a web text input stops key events before they bubble up, so the bubbling phase never sees them
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
  const isMac = Platform.OS === 'web' && typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
  return hasTouch ? undefined : isMac ? '⌘ Enter' : 'Ctrl+Enter';
}
