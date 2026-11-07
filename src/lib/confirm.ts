import { Alert, Platform } from 'react-native';

type Options = {
  title: string;
  message: string;
  actionLabel: string;
  cancelLabel: string;
};

/** Alert.alert does nothing on web, so the browser's own dialog is used there. */
export function confirmDestructive({ title, message, actionLabel, cancelLabel }: Options): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: cancelLabel, style: 'cancel', onPress: () => resolve(false) },
      { text: actionLabel, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}
