import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import { HeaderBackButton } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet } from 'react-native';

import { WebStyles } from '@/components/WebStyles';
import { DatabaseProvider } from '@/db';
import { LanguageProvider, useLanguage } from '@/i18n';
import { colors, fontFiles, fonts, radius } from '@/theme';

// Keeps the recipe list under any screen opened directly via a link, so there is always a way back to it
export const unstable_settings = { anchor: 'index' };

export default function RootLayout() {
  // Loaded at runtime (not embedded via the config plugin), so the native build stays unchanged
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  if (!fontsLoaded && !fontError) return null;

  return (
    <LanguageProvider>
      <DatabaseProvider>
        <StatusBar style="dark" />
        <WebStyles />
        <AppStack />
      </DatabaseProvider>
    </LanguageProvider>
  );
}

function AppStack() {
  const { t } = useLanguage();

  return (
    <Stack
      screenOptions={{
        headerTransparent: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
        headerBackTitleStyle: { fontFamily: fonts.body },
        headerShadowVisible: false,
        contentStyle: { backgroundColor: colors.background },
        // On the web the library's back button is labelled in English ("…, back"), so it gets a translated
        // label here. iOS and Android keep their native back button, which the system labels.
        headerLeft:
          Platform.OS === 'web'
            ? ({ canGoBack, label, href, tintColor }) =>
                canGoBack ? (
                  <HeaderBackButton
                    href={href}
                    label={label}
                    tintColor={tintColor}
                    accessibilityLabel={label ? t('common.backTo', { title: label }) : t('common.back')}
                    onPress={router.back}
                    style={styles.backButton}
                  />
                ) : null
            : undefined,
      }}
    >
      <Stack.Screen name="index" options={{ title: t('list.title') }} />
      <Stack.Screen name="add" options={{ title: t('add.title') }} />
      <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      <Stack.Screen name="dev/catalog" options={{ title: t('catalog.title') }} />
      <Stack.Screen name="recipe/new" options={{ title: t('form.newTitle') }} />
      <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
      <Stack.Screen name="recipe/edit/[id]" options={{ title: t('form.editTitle') }} />
    </Stack>
  );
}

const styles = StyleSheet.create({
  // Round, so the keyboard focus ring is round like on the other icon buttons
  backButton: { borderRadius: radius.pill },
});
