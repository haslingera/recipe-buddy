import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

// Feedback you feel on iOS and Android; it does nothing on the web. Errors are ignored: a device without a
// vibration motor (or with haptics switched off) simply doesn't give any.
const enabled = Platform.OS !== 'web';

function run(feedback: () => Promise<void>) {
  if (enabled) feedback().catch(() => {});
}

export const haptics = {
  /** A tap on a button. */
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** A choice changes: a chip, a toggle, one step more or less. */
  select: () => run(() => Haptics.selectionAsync()),
  /** Something worked, e.g. a recipe was saved. */
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  /** Something is about to be deleted. */
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};

/** Wraps a press handler so the press is felt first. Pass the result as the Pressable's onPress. */
export function withTap<Args extends unknown[]>(onPress: ((...args: Args) => void) | undefined) {
  if (!onPress) return undefined;
  return (...args: Args) => {
    haptics.tap();
    onPress(...args);
  };
}
