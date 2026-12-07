import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { useCompact } from '@/components/ui';
import { AppTabBar } from '@/components/navigation/AppTabBar';
import { backHeaderLeft, tabHeaderLeft } from '@/components/navigation/headerButtons';
import { WebStyles } from '@/components/WebStyles';
import { DatabaseProvider } from '@/db';
import { LanguageProvider, useLanguage } from '@/i18n';
import { SyncProvider } from '@/lib/sync';
import { useTestLogin } from '@/lib/testLogin';
import { colors, fontFiles, fonts } from '@/theme';

// Keeps the recipe list under any screen opened directly via a link, so there is always a way back to it
export const unstable_settings = { anchor: 'index' };

const noSubscription = () => () => {};

/**
 * False while the web build renders on the server (its output is "server", for the link import's API routes) and while
 * the browser takes over that page; true right after. The app depends on the window (its width, the stored language,
 * IndexedDB), which the server doesn't have, so on the web it starts in the browser instead of taking over the
 * server's version, which would never match. Always true on iOS and Android.
 */
function useInBrowser() {
  return useSyncExternalStore(
    noSubscription,
    () => true,
    () => Platform.OS !== 'web',
  );
}

export default function RootLayout() {
  // Loaded at runtime (not embedded via the config plugin), so the native build stays unchanged
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  const inBrowser = useInBrowser();
  if (!inBrowser || (!fontsLoaded && !fontError)) return null;

  return (
    // Follows the on-screen keyboard frame by frame on iOS and Android, so what sits on it moves with it (the app is
    // edge to edge, so the bars are see-through to it)
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
      <LanguageProvider>
        <DatabaseProvider>
          <SyncProvider>
            <StatusBar style="dark" />
            <WebStyles />
            <View style={{ flex: 1 }}>
              <AppStack />
              {/* Floats over the pages that have it, outside the stack so it stays put while pages come and go */}
              <AppTabBar />
            </View>
          </SyncProvider>
        </DatabaseProvider>
      </LanguageProvider>
    </KeyboardProvider>
  );
}

const noTitle = () => null;

// A tab's page (see src/lib/tabs.ts) isn't deeper than the one before it: no back button, no swiping back, and it
// appears at once when its tab is chosen
const tabPage = { headerLeft: tabHeaderLeft, headerBackVisible: false, gestureEnabled: false, animation: 'none' } as const;

function AppStack() {
  useTestLogin();
  const { t } = useLanguage();
  // A phone has the page's title in the bar; from 640px it is large in the content (PageHeader) and the bar has none
  const barTitle = useCompact() ? undefined : noTitle;

  return (
    <Stack
      screenOptions={{
        headerTransparent: false,
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.text,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
        headerBackTitleStyle: { fontFamily: fonts.body },
        headerShadowVisible: false,
        headerTitleAlign: 'left',
        contentStyle: { backgroundColor: colors.background },
        // Our back button on the web, the native one on iOS and Android (`headerButtons.tsx`)
        headerLeft: backHeaderLeft,
      }}
    >
      {/* These pages show their title in the bar on a phone and large in the content (PageHeader) from 640px. `title` also names the tab and "back" */}
      <Stack.Screen name="index" options={{ title: t('list.title'), headerTitle: barTitle, ...tabPage }} />
      <Stack.Screen name="cookbooks" options={{ title: t('cookbooks.title'), headerTitle: barTitle, ...tabPage }} />
      <Stack.Screen name="groceries" options={{ title: t('groceries.title'), headerTitle: barTitle, ...tabPage }} />
      <Stack.Screen name="add" options={{ title: t('add.title'), headerTitle: barTitle }} />
      <Stack.Screen name="from-photo" options={{ title: t('importPhoto.title'), headerTitle: barTitle }} />
      <Stack.Screen name="settings" options={{ title: t('settings.title'), headerTitle: barTitle, ...tabPage }} />
      <Stack.Screen name="import-recipes" options={{ title: t('recipeFiles.title'), headerTitle: barTitle }} />
      <Stack.Screen name="sign-in" options={{ title: t('signIn.title'), headerTitle: barTitle }} />
      {/* Its title is the collection's name, set by the page */}
      <Stack.Screen name="invite/[token]" options={{ title: t('invite.title'), headerTitle: barTitle }} />
      <Stack.Screen name="sent-recipes" options={{ title: t('sentList.title'), headerTitle: barTitle }} />
      <Stack.Screen name="credits" options={{ title: t('credits.title'), headerTitle: barTitle }} />
      <Stack.Screen name="sent/[token]" options={{ title: t('send.pageTitle') }} />
      <Stack.Screen name="dev/components" options={{ title: t('catalog.title') }} />
      <Stack.Screen name="dev/screens" options={{ title: t('atlas.title') }} />
      <Stack.Screen name="dev/frame" options={{ title: '', headerShown: false }} />
      <Stack.Screen name="recipe/new" options={{ title: t('form.newTitle'), headerTitle: barTitle }} />
      <Stack.Screen name="recipe/[id]" options={{ title: '' }} />
      <Stack.Screen name="recipe/edit/[id]" options={{ title: t('form.editTitle'), headerTitle: barTitle }} />
    </Stack>
  );
}
