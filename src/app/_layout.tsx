import { useFonts } from 'expo-font';
import { DefaultTheme, Stack, ThemeProvider, usePathname } from 'expo-router';
import { getFocusedRouteNameFromRoute } from 'expo-router/react-navigation';
import { StatusBar } from 'expo-status-bar';
import { useSyncExternalStore } from 'react';
import { Platform, View } from 'react-native';
import { KeyboardProvider } from 'react-native-keyboard-controller';

import { DevBridge } from '@/components/dev/DevBridge';
import { AppTabBar } from '@/components/navigation/AppTabBar';
import { pageStackOptions, tabTitle } from '@/components/navigation/pageStack';
import { OpeningPage, PageScrollbar } from '@/components/ui';
import { WebStyles } from '@/components/WebStyles';
import { DatabaseProvider } from '@/db';
// Reads the browser extension's hand-off off the address before the router sees it (web only)
import '@/lib/extensionHandoff';
import { LanguageProvider, useLanguage } from '@/i18n';
import { PageReaderHost } from '@/lib/pageReader';
import { SyncProvider } from '@/lib/sync';
import { useTestLogin } from '@/lib/testLogin';
import { fontFiles } from '@/fontFiles';
import { colors } from '@/theme';

// Keeps the tabs under any page opened directly via a link, so there is always a way back to them
export const unstable_settings = { anchor: '(tabs)' };

// The tabs' own pages, which have the tab bar and their sheet at the same place (scripts/devShell.js has them too)
const tabPaths = new Set(['/', '/cookbooks', '/groceries', '/settings']);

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
  const opensTab = tabPaths.has(usePathname());
  // The server writes this one too, so a browser shows the empty page before it has any of the app's code
  if (!inBrowser || (!fontsLoaded && !fontError)) return <OpeningPage tab={opensTab} />;

  return (
    // Follows the on-screen keyboard frame by frame on iOS and Android, so what sits on it moves with it (the app is
    // edge to edge, so the bars are see-through to it)
    <KeyboardProvider statusBarTranslucent navigationBarTranslucent preserveEdgeToEdge>
      <LanguageProvider>
        <DatabaseProvider>
          <SyncProvider>
            <StatusBar style="dark" />
            <WebStyles />
            {/* The frame behind everything, so a page coming or going or the keyboard resizing shows it, not a grey */}
            <ThemeProvider value={navigationTheme}>
              <View style={{ flex: 1, backgroundColor: colors.frame }}>
                <AppStack />
                {/* Floats over the pages that have it, outside the stack so it stays put while pages come and go */}
                <AppTabBar />
                {/* The page's scrollbar in a browser with a mouse, over the sheet's edge */}
                <PageScrollbar />
                {/* ⇧D in a browser with the developer tools: the page in the dev panel, with its knobs beside it */}
                <DevBridge />
                {/* The browser no one sees, while the link import reads a page in it (iOS and Android) */}
                <PageReaderHost />
              </View>
            </ThemeProvider>
          </SyncProvider>
        </DatabaseProvider>
      </LanguageProvider>
    </KeyboardProvider>
  );
}

const navigationTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.frame } };

function AppStack() {
  useTestLogin();
  const { t } = useLanguage();

  return (
    <Stack screenOptions={pageStackOptions}>
      {/* The four tabs, each with its own stack of pages (src/app/(tabs)/) */}
      {/* Its title names "back" on the pages over it: the tab they were opened from */}
      <Stack.Screen
        name="(tabs)"
        options={({ route }) => ({ headerShown: false, animation: 'none', title: tabTitle(t, getFocusedRouteNameFromRoute(route)) })}
      />
      {/* Pages for one task or opened from outside: over the tabs, without the tab bar. Each draws its own top, the
          back-to line (`Screen header`), with its title large on the frame under it, and hides this bar. `title` names
          the browser's tab */}
      <Stack.Screen name="add" options={{ title: t('add.title'), headerShown: false }} />
      <Stack.Screen name="extension-save" options={{ title: t('extension.pageTitle'), headerShown: false }} />
      <Stack.Screen name="from-photo" options={{ title: t('importPhoto.title'), headerShown: false }} />
      <Stack.Screen name="import-recipes" options={{ title: t('recipeFiles.title'), headerShown: false }} />
      <Stack.Screen name="tidy-tags" options={{ title: t('tagTidy.title'), headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ title: t('signIn.title'), headerShown: false }} />
      {/* Its title is the collection's name, set by the page */}
      <Stack.Screen name="invite/[token]" options={{ title: t('invite.title'), headerShown: false }} />
      <Stack.Screen name="sent/[token]" options={{ title: t('send.pageTitle'), headerShown: false }} />
      <Stack.Screen name="join" options={{ title: t('spaces.joinTitle'), headerShown: false }} />
      <Stack.Screen name="dev/screens" options={{ title: t('atlas.title') }} />
      <Stack.Screen name="dev/frame" options={{ title: '', headerShown: false }} />
      <Stack.Screen name="dev/inspect" options={{ title: '', headerShown: false }} />
      <Stack.Screen name="recipe/new" options={{ title: t('form.newTitle'), headerShown: false }} />
      <Stack.Screen name="recipe/edit/[id]" options={{ title: t('form.editTitle'), headerShown: false }} />
    </Stack>
  );
}
