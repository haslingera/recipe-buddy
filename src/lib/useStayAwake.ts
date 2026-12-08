import { activateKeepAwakeAsync, deactivateKeepAwake, isAvailableAsync } from 'expo-keep-awake';
import { useEffect, useId, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Keeps the screen on while the component is mounted and `enabled`, and says whether it is on now. Not the library's own
 * `useKeepAwake`: a browser drops its wake lock whenever it likes (the tab hidden, the window minimized, the system
 * asking), and a request made the moment a tab comes back can be refused, so in a browser the lock is watched and taken
 * again until it holds (`browserWakeLock`).
 */
export function useStayAwake(enabled = true): boolean {
  const tag = useId();
  const [awake, setAwake] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    if (Platform.OS === 'web') return browserWakeLock(setAwake);
    let active = true;
    // Releasing a lock that was never granted fails, which is fine
    const release = () => deactivateKeepAwake(tag).catch(() => {});
    (async () => {
      if (!(await isAvailableAsync())) return;
      await activateKeepAwakeAsync(tag);
      // Granted only after the component had gone
      if (!active) await release();
      else setAwake(true);
    })().catch(() => {});
    return () => {
      active = false;
      release();
      setAwake(false);
    };
  }, [tag, enabled]);

  return awake;
}

type Sentinel = { released: boolean; release: () => Promise<void>; addEventListener: (type: 'release', listener: () => void) => void };
type WakeLockNavigator = Navigator & { wakeLock?: { request: (type: 'screen') => Promise<Sentinel> } };

/**
 * Holds the browser's screen wake lock until the returned function is called. Whenever the lock is lost it is asked
 * for again: when the tab is visible again, the window gets the focus, the page is touched or clicked, or (while it is
 * visible) a moment later. Answers through `onChange` whether it holds.
 */
function browserWakeLock(onChange: (held: boolean) => void): () => void {
  const wakeLock = (navigator as WakeLockNavigator).wakeLock;
  if (!wakeLock) return () => {};
  let stopped = false;
  let sentinel: Sentinel | null = null;
  let asking = false;
  // Refusals in a row: the timer stops asking after a few, the page's own events still do
  let refused = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;

  const take = async () => {
    if (stopped || asking || (sentinel && !sentinel.released) || document.visibilityState !== 'visible') return;
    asking = true;
    try {
      const granted = await wakeLock.request('screen');
      if (stopped) {
        granted.release().catch(() => {});
        return;
      }
      sentinel = granted;
      refused = 0;
      onChange(true);
      granted.addEventListener('release', () => {
        if (stopped) return;
        onChange(false);
        // Lost while the page is still in front (the system took it back): try again shortly
        clearTimeout(retry);
        retry = setTimeout(take, 1000);
      });
    } catch {
      // Refused for now (e.g. asked while the window was just coming back, or the battery is low): the next focus,
      // touch or return of the tab asks again, and a visible page once more in a few seconds
      onChange(false);
      clearTimeout(retry);
      if (++refused < 4) retry = setTimeout(take, 5000);
    } finally {
      asking = false;
    }
  };

  const events: [EventTarget, string][] = [
    [document, 'visibilitychange'],
    [window, 'focus'],
    [window, 'pageshow'],
    [window, 'pointerdown'],
    [window, 'keydown'],
  ];
  const onEvent = () => {
    take();
  };
  events.forEach(([target, type]) => target.addEventListener(type, onEvent));
  take();

  return () => {
    stopped = true;
    clearTimeout(retry);
    events.forEach(([target, type]) => target.removeEventListener(type, onEvent));
    sentinel?.release().catch(() => {});
    sentinel = null;
    onChange(false);
  };
}

/** Whether this device can keep the screen on at all (some browsers can't); null until that is known. */
export function useCanStayAwake(): boolean | null {
  const [can, setCan] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    isAvailableAsync()
      .then((available) => active && setCan(available))
      .catch(() => active && setCan(false));
    return () => {
      active = false;
    };
  }, []);

  return can;
}
