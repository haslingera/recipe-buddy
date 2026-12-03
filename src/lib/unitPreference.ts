// The unit system recipes are shown in (Settings › Units), kept on the device like the language. The recipes
// themselves never change.
import { useSyncExternalStore } from 'react';

import { unitSystems, type UnitSystem } from './unitConversion';

const STORAGE_KEY = 'unitSystem';
const listeners = new Set<() => void>();

function read(): UnitSystem {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return (unitSystems as string[]).includes(stored ?? '') ? (stored as UnitSystem) : 'written';
  } catch {
    return 'written';
  }
}

let current: UnitSystem | null = null;

function snapshot(): UnitSystem {
  if (current === null) current = read();
  return current;
}

export function setUnitSystem(system: UnitSystem) {
  current = system;
  try {
    if (system === 'written') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, system);
  } catch {
    // Storage unavailable: the choice still applies until the app restarts
  }
  listeners.forEach((listener) => listener());
}

/** The chosen unit system; the screen updates when it changes. */
export function useUnitSystem(): UnitSystem {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot,
    // Rendered on the server (web): as written, until the browser takes over
    () => 'written',
  );
}
