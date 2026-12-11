import { useCompact } from '@/components/ui';
import { colors, fonts } from '@/theme';

import { backHeaderLeft, tabHeaderLeft } from './headerButtons';

const noTitle = () => null;

/** How every stack of pages looks: the root one (pages without the tab bar) and each tab's own. */
export const pageStackOptions = {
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
} as const;

// A tab's own page (see src/lib/tabs.ts) is the start of its stack: no back button and no swiping back
export const tabPage = { headerLeft: tabHeaderLeft, headerBackVisible: false, gestureEnabled: false } as const;

/** A phone has the page's title in the bar; from 640px it is large in the content (PageHeader) and the bar has none. */
export function useBarTitle() {
  return useCompact() ? undefined : noTitle;
}
