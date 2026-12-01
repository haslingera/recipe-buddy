import { activateKeepAwakeAsync, deactivateKeepAwake, isAvailableAsync } from 'expo-keep-awake';
import { useEffect, useId, useState } from 'react';
import { Platform } from 'react-native';

/**
 * Keeps the screen on while the component is mounted and `enabled`, and says whether this device can (some browsers
 * can't). Not the
 * library's own `useKeepAwake`: a browser drops its wake lock whenever the tab is hidden, so it is taken again here once
 * the tab is back.
 */
export function useStayAwake(enabled = true): boolean {
  const tag = useId();
  const [awake, setAwake] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    // Releasing a lock that was never granted fails, which is fine
    const release = () => deactivateKeepAwake(tag).catch(() => {});
    const request = async () => {
      if (!(await isAvailableAsync())) return;
      await activateKeepAwakeAsync(tag);
      // Granted only after the component had gone
      if (!active) await release();
      else setAwake(true);
    };
    // E.g. a browser refuses while the battery is low: the screen then simply behaves as usual
    const take = () => request().catch(() => {});
    take();

    const onVisible = () => {
      if (document.visibilityState === 'visible') take();
    };
    if (Platform.OS === 'web') document.addEventListener('visibilitychange', onVisible);
    return () => {
      active = false;
      if (Platform.OS === 'web') document.removeEventListener('visibilitychange', onVisible);
      release();
      setAwake(false);
    };
  }, [tag, enabled]);

  return awake;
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
