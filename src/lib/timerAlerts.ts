// The alert at the end of a cooking timer, for when the app isn't open to ring itself: a notification with the
// chime, on the lock screen and as a banner. While the app is open it rings by itself (TimerAlarm), so a notification
// arriving then is not shown. iOS and Android; the web has its own (timerAlerts.web.ts).
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Platform } from 'react-native';

import type { CookingTimer } from './cookingTimer';

const channelId = 'timers';
let prepared: Promise<boolean> | null = null;

/** Once: the timers' channel and the permission to notify (asked the first time a timer starts). */
function prepare(timer: CookingTimer): Promise<boolean> {
  prepared ??= (async () => {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({ shouldShowBanner: false, shouldShowList: false, shouldPlaySound: false, shouldSetBadge: false }),
    });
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

/** Android rings on the second only with the exact alarm permission ("Alarms & reminders"); without it, about then. */
async function exact(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  try {
    return (await Notifications.getExactAlarmPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

// Scheduling is asynchronous, so a cancel can come before the id is known: each timer's latest request wins
const scheduled = new Map<string, Promise<string | null>>();

export function scheduleTimerAlert(timer: CookingTimer) {
  if (timer.endsAt === null) return;
  const endsAt = timer.endsAt;
  const request = (async () => {
    if (!(await prepare(timer))) return null;
    if (endsAt <= Date.now()) return null;
    return Notifications.scheduleNotificationAsync({
      content: {
        title: timer.alert.title,
        body: timer.alert.body,
        sound: 'chime.wav',
        data: { recipeId: timer.recipeId, step: timer.step, timerId: timer.id },
        interruptionLevel: 'timeSensitive',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: endsAt,
        channelId,
        delivery: (await exact()) ? 'alarmClock' : 'bestEffort',
      },
    });
  })().catch(() => null);
  scheduled.set(timer.id, request);
}

export function cancelTimerAlert(id: string) {
  const request = scheduled.get(id);
  if (!request) return;
  scheduled.delete(id);
  request.then((identifier) => {
    if (identifier) Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
  });
}

/** The alerts survive the app closing on iOS and Android, so there is nothing to set up again. */
export function restoreTimerAlerts(_timers: CookingTimer[]) {}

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
