import { ClipboardPasteButton, isPasteButtonAvailable } from 'expo-clipboard';
import { getLocales } from 'expo-localization';
import { Platform, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { controlMetrics } from './size';

type Props =
  | {
      /** Takes text and links (the default), as the link field does. */
      kind?: 'text';
      /** What was pasted, as text. */
      onPaste: (text: string) => void;
    }
  | {
      /** Takes a picture, as the photo sheets do. */
      kind: 'image';
      /** The picture that was pasted, as a JPEG data address (`data:image/jpeg;base64,…`). */
      onPaste: (image: string) => void;
    };

/** The capsule, centered in the room of a small control, which is what a field's trailing place holds. */
const height = 32;

/**
 * iOS's own Paste button (UIPasteControl), which hands the app the clipboard without the system asking "Allow Paste?".
 * `kind="image"` takes a picture instead (the photo sheets). Apple draws it: only its colors and corners can be chosen, and its label ("Paste", "Einsetzen") is in the app's iOS
 * language, not the one chosen in Settings. Renders nothing on Android, the web and iOS before 16, so the catalog can't
 * show it there.
 */
export function PasteButton({ kind = 'text', onPaste }: Props) {
  if (Platform.OS !== 'ios' || !isPasteButtonAvailable) return null;
  // Its width has to be given. The app's iOS language is the first of the device's languages it has (English or
  // German), and German "Einsetzen" needs more room than "Paste"
  const german = getLocales().find((locale) => locale.languageCode === 'en' || locale.languageCode === 'de')?.languageCode === 'de';
  return (
    <View style={styles.room}>
      <ClipboardPasteButton
        acceptedContentTypes={kind === 'image' ? ['image'] : ['url', 'plain-text']}
        imageOptions={kind === 'image' ? { format: 'jpeg', jpegQuality: 0.9 } : undefined}
        backgroundColor={colors.accent}
        foregroundColor={colors.onAccent}
        cornerStyle="capsule"
        displayMode="labelOnly"
        style={[styles.button, { width: german ? 104 : 78 }]}
        onPress={(data) => {
          if (kind === 'image' ? data.type === 'image' : data.type === 'text') onPaste(data.type === 'image' ? data.data : data.text);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  room: { height: controlMetrics('small').height, justifyContent: 'center' },
  button: { height },
});
