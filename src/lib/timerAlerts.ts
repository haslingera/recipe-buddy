// The alert at the end of a cooking timer, for when the app isn't open to ring itself: a notification with the
// chime, on the lock screen and as a banner. While the app is open it rings by itself (TimerAlarm), so a notification
// arriving then is not shown. iOS and Android; the web has its own (timerAlerts.web.ts).
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { ringFor, type CookingTimer } from './cookingTimer';
import { iosCheck } from './devTools';

const channelId = 'timers';
let prepared: Promise<boolean> | null = null;

Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    // The app in front rings by itself, but no longer for a timer that has been up for a while: one Android held back
    // until then says so itself, or nothing would
    const { endsAt } = (notification.request.content.data ?? {}) as { endsAt?: unknown };
    const late = typeof endsAt === 'number' && Date.now() - endsAt > ringFor;
    return { shouldShowBanner: late, shouldShowList: late, shouldPlaySound: late, shouldSetBadge: false };
  },
});

/** Once: the timers' channel and the permission to notify (asked the first time a timer starts). */
function prepare(timer: CookingTimer): Promise<boolean> {
  // The iPhone check has nobody to answer the system's question, which would stay over every picture after it
  if (iosCheck) return Promise.resolve(false);
  prepared ??= (async () => {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(channelId, {
        name: timer.alert.channel,
        importance: AndroidImportance.MAX,
        sound: 'chime.wav',
        vibrationPattern: [0, 400, 200, 400],
        lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) return false;
    return (await Notifications.requestPermissionsAsync()).granted;
  })().catch((error: unknown) => {
    // Without this nothing would say why timers never notify (seen in the device log, `adb logcat`)
    console.warn('Timer alerts unavailable:', error);
    return false;
  });
  return prepared;
}

/**
 * Android rings on the second only with the exact alarm permission ("Alarms & reminders"), which a newly installed app
 * doesn't have. Without it a timer is minutes late with the screen off (measured: 5 minutes rang after 7).
 */
async function exact(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    const permission = await Notifications.getExactAlarmPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) askAboutAlarms();
    return permission.granted;
  } catch {
    return false;
  }
}

// Whether to ask about it, once: with the first timer (`AlarmSheet`)
const askedKey = 'cooking.alarmsAsked';
const questionListeners = new Set<() => void>();
let asking = false;

function setAsking(value: boolean) {
  asking = value;
  questionListeners.forEach((listener) => listener());
}

function askAboutAlarms() {
  try {
    if (localStorage.getItem(askedKey)) return;
  } catch {
    return;
  }
  setAsking(true);
}

function answerAlarms(allow: boolean) {
  setAsking(false);
  try {
    localStorage.setItem(askedKey, '1');
  } catch {
    // Storage unavailable: asked again after the app restarts
  }
  if (!allow) return;
  Notifications.requestExactAlarmPermissionsAsync()
    .then(({ granted }) => {
      // The timers already running ring on time too
      if (granted) running.forEach(scheduleTimerAlert);
    })
    .catch(() => {});
}

const subscribeQuestion = (listener: () => void) => {
  questionListeners.add(listener);
  return () => questionListeners.delete(listener);
};

/** Whether the person is to be asked now if timers may ring on time (Android), and their answer. */
export function useAlarmQuestion() {
  return { asking: useSyncExternalStore(subscribeQuestion, () => asking, () => false), answer: answerAlarms };
}

// A timer's alert goes by the timer's own id, so it is found again after the app was closed. What is asked for one timer
// is done in turn: a minute more cancels its alert and sets a new one under the same id
const turns = new Map<string, Promise<unknown>>();
function inTurn(id: string, work: () => Promise<unknown>) {
  const turn = (turns.get(id) ?? Promise.resolve()).then(work).catch(() => {});
  turns.set(id, turn);
  turn.then(() => {
    if (turns.get(id) === turn) turns.delete(id);
  });
}

export function scheduleTimerAlert(timer: CookingTimer) {
  if (timer.endsAt === null) return;
  const endsAt = timer.endsAt;
  inTurn(timer.id, async () => {
    if (!(await prepare(timer))) return;
    const delivery = (await exact()) ? 'alarmClock' : 'bestEffort';
    if (endsAt <= Date.now()) return;
    await Notifications.scheduleNotificationAsync({
      identifier: timer.id,
      content: {
        title: timer.alert.title,
        body: timer.alert.body,
        sound: 'chime.wav',
        data: { recipeId: timer.recipeId, step: timer.step, timerId: timer.id, endsAt },
        interruptionLevel: 'timeSensitive',
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: endsAt, channelId, delivery },
    });
  });
}

/** No alert any more: neither the one to come nor the one still in the notifications. */
export function cancelTimerAlert(id: string) {
  inTurn(id, () => Promise.allSettled([Notifications.cancelScheduledNotificationAsync(id), Notifications.dismissNotificationAsync(id)]));
}

let running: CookingTimer[] = [];

/** The alerts survive the app closing on iOS and Android, so there is nothing to set up again: only which there are. */
export function restoreTimerAlerts(timers: CookingTimer[]) {
  running = timers;
}

let handledLaunch = false;

/** Tapping a timer's notification: which recipe and step it was. Also the one that opened the app. */
export function onTimerAlertOpened(open: (target: { recipeId: string; step: number }) => void): () => void {
  const handle = (response: Notifications.NotificationResponse | null) => {
    const data = response?.notification.request.content.data as { recipeId?: unknown; step?: unknown } | undefined;
    if (typeof data?.recipeId === 'string' && typeof data.step === 'number') open({ recipeId: data.recipeId, step: data.step });
  };
  if (!handledLaunch) {
    handledLaunch = true;
    Notifications.getLastNotificationResponseAsync().then(handle).catch(() => {});
  }
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
