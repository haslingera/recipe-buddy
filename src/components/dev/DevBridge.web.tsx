import { usePathname } from 'expo-router';
import { useEffect, useState } from 'react';

import { motionOverride } from '@/components/ui';
import { useLanguage, type LanguagePreference } from '@/i18n';
import { devHandleName, devValue, type DevHandle } from '@/lib/devBridge';
import { showDevTools } from '@/lib/devTools';
import { knobs } from '@/lib/knobs';
import { testProfile } from '@/lib/testProfile';

const inFrame = (() => {
  try {
    return typeof window !== 'undefined' && window.top !== window.self;
  } catch {
    return true;
  }
})();

/**
 * The developer tools' way into the dev panel (web, where they show): ⇧D, when not typing, opens the page in the dev
 * panel (/dev/inspect: the app in a frame with its knobs beside it), and inside the panel's frame goes back to the page
 * alone. In a frame it also offers the panel its knobs, reduced motion, language and page (src/lib/devBridge.ts).
 */
export function DevBridge() {
  if (!showDevTools) return null;
  return <Bridge />;
}

function Bridge() {
  const { preference, setPreference } = useLanguage();
  const pathname = usePathname();
  const [handle] = useState(() => ({ language: devValue<LanguagePreference>(preference), path: devValue('') }));
  // Only for the panel beside it: a page on its own (or in the screen atlas's frames) has no use for it
  useEffect(() => {
    if (!inFrame) return;
    const offered: DevHandle = {
      knobs: { get: knobs.get, subscribe: knobs.subscribe, set: knobs.set, setAll: knobs.setAll, reset: knobs.reset, shown: { get: knobs.shown, subscribe: knobs.subscribe } },
      motion: motionOverride,
      language: { ...handle.language, set: setPreference },
      path: handle.path,
    };
    (window as unknown as Record<string, DevHandle>)[devHandleName] = offered;
  }, [handle, setPreference]);
  useEffect(() => handle.language.put(preference), [handle, preference]);
  // The router's path at once; its query once the address has caught up (a moment later on the web)
  useEffect(() => {
    handle.path.put(pathname);
    const timer = setTimeout(() => {
      if (window.location.pathname === pathname) handle.path.put(`${pathname}${window.location.search}`);
    }, 50);
    return () => clearTimeout(timer);
  }, [handle, pathname]);

  // ⇧D, unless typing
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as Partial<HTMLElement> | null;
      if (typeof target?.closest === 'function' && target.closest('input, textarea, [contenteditable="true"]')) return;
      if (!event.shiftKey || event.metaKey || event.ctrlKey || event.altKey || event.key.toLowerCase() !== 'd') return;
      event.preventDefault();
      // The page without its test profile: the panel says which recipes it shows
      const query = new URLSearchParams(window.location.search);
      query.delete('testProfile');
      const here = `${window.location.pathname}${query.size ? `?${query}` : ''}`;
      // In the panel's frame the panel takes the tab back to the page alone, with the recipes it shows
      if (inFrame) {
        window.parent.postMessage({ type: 'recipebuddy-dev-leave' }, window.location.origin);
        return;
      }
      if (window.location.pathname === '/dev/inspect') return;
      // The panel's own recipe sets (`dev-…`) are not the tab's: its "Mine" is the profile the tab had before them
      const profile = testProfile()?.startsWith('dev-') ? null : testProfile();
      window.location.assign(`/dev/inspect?path=${encodeURIComponent(here)}${profile ? `&profile=${encodeURIComponent(profile)}` : ''}`);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  return null;
}
