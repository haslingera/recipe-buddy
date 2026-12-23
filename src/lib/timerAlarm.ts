// Ringing while the app is open: when a timer is up, the chime plays and the device vibrates, again every 30 seconds
// for up to two minutes until it is stopped or given more time. In a browser the tab's title says so as well, for a
// tab in the background. Notifications cover the app being closed (src/lib/timerAlerts.ts).
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useEffect, useRef } from 'react';
import { Platform, Vibration } from 'react-native';

import { isDone, subscribeNow, useTimers, type CookingTimer } from './timers';
import { restoreTimerAlerts } from './timerAlerts';

const again = 30_000;
const ringFor = 120_000;

let player: AudioPlayer | null = null;

function chime() {
  try {
    if (!player) {
      // The chime plays even with the ring switch on silent: a timer is asked for
      setAudioModeAsync({ playsInSilentMode: true }).catch(() => {});
      player = createAudioPlayer(require('../../assets/sounds/chime.wav'));
    }
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // No sound to be had: the timer still shows it is up
  }
  try {
    Vibration.vibrate(Platform.OS === 'android' ? [0, 400, 200, 400] : [0, 400]);
  } catch {
    // Not every device vibrates
  }
}

/**
 * Rings for timers that are up while the app is open. `titleFor` says what a browser tab's title becomes meanwhile
 * ("Check now · Shakshuka"). Used once, at the root of the app.
 */
export function useTimerAlarm(titleFor: (timer: CookingTimer) => string) {
  const timers = useTimers();
  // The clock runs while a timer runs, and while one that is up may still ring again
  const live = timers.some((timer) => timer.endsAt !== null);
  // When each timer that is up last rang
  const rang = useRef(new Map<string, number>());
  const savedTitle = useRef<string | null>(null);
  const title = useRef(titleFor);
  useEffect(() => {
    title.current = titleFor;
  });

  useEffect(() => restoreTimerAlerts(timers), [timers]);

  // Looked at with the clock, without rendering: this sits in the tab bar, which would render with every look
  useEffect(() => {
    const look = () => {
      const at = Date.now();
      let ring = false;
      const up = timers.filter((timer) => isDone(timer, at) && timer.endsAt !== null);
      for (const id of [...rang.current.keys()]) if (!up.some((timer) => timer.id === id)) rang.current.delete(id);
      for (const timer of up) {
        const endedAgo = at - (timer.endsAt ?? at);
        const last = rang.current.get(timer.id);
        if (endedAgo > ringFor) {
          // Ended long ago (the app was closed): it shows it is up, but no sound now
          if (last === undefined) rang.current.set(timer.id, at);
          continue;
        }
        if (last === undefined || at - last >= again) {
          rang.current.set(timer.id, at);
          ring = true;
        }
      }
      if (ring) chime();

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const first = up[0];
        if (first) {
          savedTitle.current ??= document.title;
          document.title = title.current(first);
        } else if (savedTitle.current !== null) {
          document.title = savedTitle.current;
          savedTitle.current = null;
        }
      }
    };
    look();
    return live ? subscribeNow(look) : undefined;
  }, [timers, live]);
}
