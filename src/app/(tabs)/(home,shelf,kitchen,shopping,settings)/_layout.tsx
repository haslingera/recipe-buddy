import { DefaultTheme, Stack, ThemeProvider, useIsFocused } from 'expo-router';
import { useMemo } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { pageStackOptions, tabPage, useBarTitle } from '@/components/navigation/pageStack';
import { MotionUnseen, TabBackdrop } from '@/components/ui';
import { useLanguage } from '@/i18n';

// Each tab's stack starts on its own page; a page opened from a link starts above it, so back leads there. The groups
// are the tabs (src/lib/tabs.ts): Recipes is "home", so it comes first in the alphabet, which is where a recipe or
// cookbook opened from a link (or a reload) lands
export const unstable_settings = {
  anchor: 'index',
  shelf: { anchor: 'cookbooks' },
  kitchen: { anchor: 'just-cook' },
  shopping: { anchor: 'groceries' },
  settings: { anchor: 'settings' },
};

/**
 * One tab's stack of pages. Its own page comes first (src/app/(tabs)/(<tab>)/); a recipe and a cookbook open in
 * whichever tab they are opened from (they are in every tab: `recipe/[id]`, `cookbook/[id]` here).
 */
export default function TabStack({ segment }: { segment: string }) {
  const { t } = useLanguage();
  const barTitle = useBarTitle();
  const focused = useIsFocused();

  // The tabs navigator renders every tab's layout again on each change of tab; the same element lets React leave the
  // stack and its pages (a hidden tab's whole page) as they are
  const stack = useMemo(
    () => (
      <Stack screenOptions={pageStackOptions}>
        {/* A tab's own page draws its own top, its title shrinking as it scrolls (`Screen shrinkingTitle`), and hides
            this bar. `title` also names "back" */}
        {segment === '(home)' && <Stack.Screen name="index" options={{ title: t('list.title'), headerTitle: barTitle, ...tabPage }} />}
        {segment === '(shelf)' && <Stack.Screen name="cookbooks" options={{ title: t('cookbooks.title'), headerTitle: barTitle, ...tabPage }} />}
        {segment === '(kitchen)' && <Stack.Screen name="just-cook" options={{ title: t('justCook.title'), headerTitle: barTitle, ...tabPage }} />}
        {segment === '(kitchen)' && <Stack.Screen name="cook/[idea]" options={{ title: '', headerShown: false }} />}
        {segment === '(shopping)' && <Stack.Screen name="groceries" options={{ title: t('groceries.title'), headerTitle: barTitle, ...tabPage }} />}
        {segment === '(settings)' && <Stack.Screen name="settings" options={{ title: t('settings.title'), headerTitle: barTitle, ...tabPage }} />}
        {segment === '(settings)' && <Stack.Screen name="sent-recipes" options={{ title: t('sentList.title'), headerShown: false }} />}
        {segment === '(settings)' && <Stack.Screen name="credits" options={{ title: t('credits.title'), headerShown: false }} />}
        {segment === '(settings)' && <Stack.Screen name="dev/components" options={{ title: t('catalog.title') }} />}
        {segment === '(settings)' && <Stack.Screen name="sharing" options={{ title: t('spaces.shareTitle'), headerShown: false }} />}
        {segment === '(settings)' && <Stack.Screen name="grocery-suggestions" options={{ title: t('grocerySuggestions.title'), headerShown: false }} />}
        {segment === '(settings)' && <Stack.Screen name="food-preferences" options={{ title: t('foodPreferences.title'), headerShown: false }} />}
        {segment === '(settings)' && <Stack.Screen name="tags" options={{ title: t('tags.title'), headerShown: false }} />}
        {/* A page deeper than a tab draws its own top, the back-to line (`Screen header`), and hides this bar. No title
            either until the page sets its own: Expo Router would name it by its file, "cookbook/[id]" */}
        <Stack.Screen name="recipe/[id]" options={{ title: '', headerShown: false }} />
        <Stack.Screen name="cookbook/[id]" options={{ title: '', headerShown: false }} />
      </Stack>
    ),
    [segment, t, barTitle],
  );

  // While hidden, what changes in it (ticked groceries going behind their switch as the list is left) moves at once
  const unseen = (
    <MotionUnseen unseen={!focused}>
      <TabBackdrop>
        <ThemeProvider value={tabTheme}>{stack}</ThemeProvider>
      </TabBackdrop>
    </MotionUnseen>
  );
  if (Platform.OS !== 'web') return unseen;
  // A hidden tab keeps its layout on the web (see `detachInactiveScreens` in the tabs' layout): it is only not drawn,
  // which also takes it out of reach of a tap, the keyboard and a screen reader
  return <View {...tabMark} style={[styles.tab, !focused && styles.hidden]}>{unseen}</View>;
}

// The tab's pages have no background behind them of the navigation's own, so the tab's stand-in sheet shows until its
// page is drawn (`TabBackdrop`); a page opened in the tab draws the frame itself (`contentStyle`)
const tabTheme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: 'transparent' } };

// Nothing around a tab's pages may clip them (`WebStyles`)
const tabMark = { dataSet: { tabPages: 'true' } } as object;

const styles = StyleSheet.create({
  tab: { flex: 1 },
  hidden: { visibility: 'hidden' } as object,
});
