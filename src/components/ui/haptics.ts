import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Feedback you feel on iOS and Android; it does nothing on the web. Errors are ignored: a device without a
// vibration motor (or with haptics switched off) simply doesn't give any.
const enabled = Platform.OS !== 'web';

/**
 * On Android the system's own feedback for a touch (`performHapticFeedback`), which is made for presses in quick
 * succession: a vibration started with `Vibrator.vibrate` is cut off by the next one, so tapping the tab bar quickly
 * soon felt like nothing. If the system has no such feedback, the vibration is the fallback.
 */
function feel(android: Haptics.AndroidHaptics, other: () => Promise<void>) {
  if (!enabled) return;
  // Never lets a failing vibration get in the way of the press it belongs to (`withTap` calls this before `onPress`)
  try {
    const feedback = Platform.OS === 'android' ? Haptics.performAndroidHapticsAsync(android).catch(other) : other();
    feedback.catch(() => {});
  } catch {
    // no feedback on this device
  }
}

export const haptics = {
  /** A tap on a button. */
  tap: () => feel(Haptics.AndroidHaptics.Virtual_Key, () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A choice changes: a chip, a toggle, one step more or less. */
  select: () => feel(Haptics.AndroidHaptics.Clock_Tick, () => Haptics.selectionAsync()),
  /** Something worked, e.g. a recipe was saved. */
  success: () => feel(Haptics.AndroidHaptics.Confirm, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Something is about to be deleted. */
  warning: () => feel(Haptics.AndroidHaptics.Reject, () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};

/** Wraps a press handler so the press is felt first. Pass the result as the Pressable's onPress. */
export function withTap<Args extends unknown[]>(onPress: ((...args: Args) => void) | undefined) {
  if (!onPress) return undefined;
  return (...args: Args) => {
    haptics.tap();
    onPress(...args);
  };
}
