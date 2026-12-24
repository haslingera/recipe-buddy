// Features that are being tried out: off until someone turns them on in Settings › Beta, kept on the device like the
// other settings.
import { useSyncExternalStore } from 'react';

const storageKey = 'beta.justCook';
const listeners = new Set<() => void>();
let current: boolean | null = null;

function snapshot(): boolean {
  if (current === null) {
    try {
      current = localStorage.getItem(storageKey) === 'on';
    } catch {
      current = false;
    }
  }
  return current;
}

/** Asked once, outside rendering: what is stored, also while the page is still the server's. */
export const isJustCookOn = snapshot;

export function setJustCookOn(on: boolean) {
  current = on;
  try {
    if (on) localStorage.setItem(storageKey, 'on');
    else localStorage.removeItem(storageKey);
  } catch {
    // Storage unavailable: the choice still applies until the app restarts
  }
  listeners.forEach((listener) => listener());
}

/** Whether Just cook has its tab. */
export function useJustCookOn(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot,
    // Rendered on the server (web): off, until the browser takes over
    () => false,
  );
}
