import { useCompact } from '@/components/ui';
import type { useLanguage } from '@/i18n';
import { tabs } from '@/lib/tabs';
import { colors, fonts } from '@/theme';

import { backHeaderLeft, tabHeaderLeft } from './headerButtons';

const noTitle = () => null;

/** How every stack of pages looks: the root one (pages without the tab bar) and each tab's own. */
export const pageStackOptions = {
  headerTransparent: false,
  // The bars and what is behind the pages are the frame; each page draws its sheet on it (`Screen`)
  headerStyle: { backgroundColor: colors.frame },
  headerTintColor: colors.text,
  headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
  headerBackTitleStyle: { fontFamily: fonts.body },
  headerShadowVisible: false,
  headerTitleAlign: 'left',
  contentStyle: { backgroundColor: colors.frame },
  // Our back button on the web, the native one on iOS and Android (`headerButtons.tsx`)
  headerLeft: backHeaderLeft,
} as const;

// A tab's own page (see src/lib/tabs.ts) is the start of its stack: no back button and no swiping back
// Its bar is hidden from the start: the page draws its own top, a title that shrinks as it scrolls (`Screen
// shrinkingTitle`). Hidden only once the page had rendered, the bar showed its small title alone for a moment
// It has no background of its own, so the tab's stand-in sheet shows through until it is drawn (`TabBackdrop`)
export const tabPage = {
  headerLeft: tabHeaderLeft,
  headerBackVisible: false,
  gestureEnabled: false,
  headerShown: false,
  contentStyle: { backgroundColor: 'transparent' },
} as const;

/** A phone has the page's title in the bar; from 640px it is large in the content (PageHeader) and the bar has none. */
export function useBarTitle() {
  return useCompact() ? undefined : noTitle;
}

const titles = { recipes: 'list.title', cookbooks: 'cookbooks.title', justCook: 'justCook.title', groceries: 'groceries.title', settings: 'settings.title' } as const;

/** A tab's name, by its group (`(home)`); Recipes before any tab is chosen. */
export function tabTitle(t: ReturnType<typeof useLanguage>['t'], group: string | undefined) {
  const tab = tabs.find((each) => each.group === group) ?? tabs[0];
  return t(titles[tab.key]);
}
