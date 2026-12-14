import { ClipboardPasteButton, isPasteButtonAvailable } from 'expo-clipboard';
import { getLocales } from 'expo-localization';
import { Platform, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { controlMetrics } from './size';

type Props = {
  /** What was pasted, as text. */
  onPaste: (text: string) => void;
};

/** The capsule, centered in the room of a small control, which is what a field's trailing place holds. */
const height = 32;

/**
 * iOS's own Paste button (UIPasteControl), which hands the app the clipboard without the system asking "Allow Paste?".
 * Apple draws it: only its colors and corners can be chosen, and its label ("Paste", "Einsetzen") is in the app's iOS
 * language, not the one chosen in Settings. Renders nothing on Android, the web and iOS before 16, so the catalog can't
 * show it there.
 */
export function PasteButton({ onPaste }: Props) {
  if (Platform.OS !== 'ios' || !isPasteButtonAvailable) return null;
  // Its width has to be given. The app's iOS language is the first of the device's languages it has (English or
  // German), and German "Einsetzen" needs more room than "Paste"
  const german = getLocales().find((locale) => locale.languageCode === 'en' || locale.languageCode === 'de')?.languageCode === 'de';
  return (
    <View style={styles.room}>
      <ClipboardPasteButton
        acceptedContentTypes={['url', 'plain-text']}
        backgroundColor={colors.accent}
        foregroundColor={colors.onAccent}
        cornerStyle="capsule"
        displayMode="labelOnly"
        style={[styles.button, { width: german ? 104 : 78 }]}
        onPress={(data) => {
          if (data.type === 'text') onPaste(data.text);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  room: { height: controlMetrics('small').height, justifyContent: 'center' },
  button: { height },
});
