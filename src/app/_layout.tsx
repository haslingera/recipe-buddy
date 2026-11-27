import { useFonts } from 'expo-font';
import { router, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Platform } from 'react-native';

import { HeaderActions, IconButton } from '@/components/ui';
import { WebStyles } from '@/components/WebStyles';
import { ArrowLeftIcon } from '@/components/ui/icons';
import { DatabaseProvider } from '@/db';
import { LanguageProvider, useLanguage } from '@/i18n';
import { colors, fontFiles, fonts } from '@/theme';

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

const noTitle = () => null;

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
        // On the web the library's back button is a PNG arrow labelled in English ("…, back") with its own
        // spacing, so it is replaced by our icon button. It is always there (except on the list itself): a page
        // opened directly has nothing to go back to, so the button leads to the list. iOS and Android keep their
        // native back button.
        headerLeft:
          Platform.OS === 'web'
            ? ({ canGoBack, label }) => (
                <HeaderActions side="left">
                  <IconButton
                    icon={ArrowLeftIcon}
                    label={
                      canGoBack
                        ? label
                          ? t('common.backTo', { title: label })
                          : t('common.back')
                        : t('common.backTo', { title: t('list.title') })
                    }
                    onPress={canGoBack ? router.back : () => router.replace('/')}
                  />
                </HeaderActions>
              )
            : undefined,
      }}
    >
      {/* These pages show their title large in the content (PageHeader). `title` still names the tab and "back" */}
      <Stack.Screen name="index" options={{ title: t('list.title'), headerTitle: noTitle, headerLeft: () => null }} />
      <Stack.Screen name="add" options={{ title: t('add.title'), headerTitle: noTitle }} />
      <Stack.Screen name="settings" options={{ title: t('settings.title') }} />
      <Stack.Screen name="dev/components" options={{ title: t('catalog.title') }} />
      <Stack.Screen name="recipe/new" options={{ title: t('form.newTitle'), headerTitle: noTitle }} />
      <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
      <Stack.Screen name="recipe/edit/[id]" options={{ title: t('form.editTitle'), headerTitle: noTitle }} />
    </Stack>
  );
}
