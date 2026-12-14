import { ClipboardPasteButton, isPasteButtonAvailable } from 'expo-clipboard';
import { getLocales } from 'expo-localization';
import { Platform, StyleSheet } from 'react-native';

import { colors } from '@/theme';

type Props = {
  /** What was pasted, as text. */
  onPaste: (text: string) => void;
};

/** As tall as a small control less the room around it inside a field, so it sits in a field's trailing place. */
const height = 32;

/**
 * iOS's own Paste button (UIPasteControl), which hands the app the clipboard without the system asking "Allow Paste?".
 * Apple draws it: only its colors and corners can be chosen, and its label ("Paste", "Einsetzen") follows the device's
 * language, not the app's. Renders nothing on Android, the web and iOS before 16, so the catalog can't show it here.
 */
export function PasteButton({ onPaste }: Props) {
  if (Platform.OS !== 'ios' || !isPasteButtonAvailable) return null;
  // Its width has to be given; English "Paste" is short, other languages need more ("Einsetzen")
  const english = getLocales()[0]?.languageCode === 'en';
  return (
    <ClipboardPasteButton
      acceptedContentTypes={['url', 'plain-text']}
      backgroundColor={colors.accent}
      foregroundColor={colors.onAccent}
      cornerStyle="capsule"
      displayMode="labelOnly"
      style={[styles.button, { width: english ? 78 : 104 }]}
      onPress={(data) => {
        if (data.type === 'text') onPaste(data.text);
      }}
    />
  );
}

const styles = StyleSheet.create({
  button: { height },
});
