import { useFonts } from 'expo-font';
import { Redirect } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { ExtensionPopup, extensionPopupStates } from '@/components/extension/ExtensionPopup';
import { Text } from '@/components/ui';
import { showDevTools } from '@/lib/devTools';
import { colors, extensionFontFiles, spacing } from '@/theme';

/** The browser extension's popup in each state, where its build copies it from (`npm run extension:build`). */
export default function ExtensionPopupsScreen() {
  const [fontsLoaded] = useFonts(extensionFontFiles);
  if (!showDevTools) return <Redirect href="/" />;
  // The build copies the popups, fonts included, as soon as they are there
  if (!fontsLoaded) return null;
  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.row}>
      {extensionPopupStates.map((state) => (
        <View key={state} style={styles.state}>
          <Text variant="label">{state}</Text>
          <View testID={`extension-popup:${state}`}>
            <ExtensionPopup state={state} />
          </View>
        </View>
      ))}
      <View style={styles.state}>
        <Text variant="label">found, pages marked</Text>
        <ExtensionPopup state="found" marking />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: colors.frame },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: spacing.xl, padding: spacing.xl },
  state: { gap: spacing.s },
});
