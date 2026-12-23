// The alert at the end of a cooking timer in a browser: while the page is in front it rings by itself (TimerAlarm);
// with the tab in the background, a system notification says so too, if the browser allows it. A closed tab can't.
import type { CookingTimer } from './cookingTimer';

const waiting = new Map<string, ReturnType<typeof setTimeout>>();
const openers = new Set<(target: { recipeId: string; step: number }) => void>();
let asked = false;

function supported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function scheduleTimerAlert(timer: CookingTimer) {
  if (timer.endsAt === null || !supported()) return;
  // Asked the first time a timer starts, which is a tap, as browsers want
  if (!asked && Notification.permission === 'default') {
    asked = true;
    Notification.requestPermission().catch(() => {});
  }
  cancelTimerAlert(timer.id);
  waiting.set(
    timer.id,
    setTimeout(() => {
      waiting.delete(timer.id);
      if (document.visibilityState === 'visible' || Notification.permission !== 'granted') return;
      try {
        const notification = new Notification(timer.alert.title, { body: timer.alert.body, tag: timer.id });
        notification.onclick = () => {
          window.focus();
          notification.close();
          openers.forEach((open) => open({ recipeId: timer.recipeId, step: timer.step }));
        };
      } catch {
        // Some browsers only notify from a service worker: the tab still rings
      }
    }, Math.max(0, timer.endsAt - Date.now())),
  );
}

export function cancelTimerAlert(id: string) {
  const timeout = waiting.get(id);
  if (timeout !== undefined) clearTimeout(timeout);
  waiting.delete(id);
}

/** After a reload: the running timers get their alerts again. */
export function restoreTimerAlerts(timers: CookingTimer[]) {
  timers.forEach((timer) => {
    if (timer.endsAt !== null && timer.endsAt > Date.now() && !waiting.has(timer.id)) scheduleTimerAlert(timer);
  });
}

/** Only Android asks whether timers may ring on time. */
export function useAlarmQuestion() {
  return { asking: false, answer: (_allow: boolean) => {} };
}

export function onTimerAlertOpened(open: (target: { recipeId: string; step: number }) => void): () => void {
  openers.add(open);
  return () => openers.delete(open);
}
