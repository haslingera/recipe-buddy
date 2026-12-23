import { Tabs } from 'expo-router/js-tabs';
import { Platform } from 'react-native';

import { colors } from '@/theme';

// Recipes is the tab the app starts on, and the one back leads to from another tab's start
export const unstable_settings = { anchor: '(home)' };

const noBar = () => null;

/**
 * The app's places (src/lib/tabs.ts), each with its own stack of pages. A tab once opened stays mounted, hidden
 * while another is shown, so switching back shows it as it was left. The bar itself is `AppTabBar`, drawn over the
 * whole app in the root layout, so it can slide away for the pages that don't have it.
 */
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={noBar}
      backBehavior="initialRoute"
      // On the web the navigator would hide a tab with `display: none`: every view in it that follows its size then
      // reports nothing, and reports again when the tab comes back, and each report renders. The tab's own layout
      // hides it there instead (`TabStack`). iOS and Android hide it natively
      detachInactiveScreens={Platform.OS !== 'web'}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.frame } }}
    >
      <Tabs.Screen name="(home)" />
      <Tabs.Screen name="(shelf)" />
      <Tabs.Screen name="(kitchen)" />
      <Tabs.Screen name="(shopping)" />
      <Tabs.Screen name="(settings)" />
    </Tabs>
  );
}
