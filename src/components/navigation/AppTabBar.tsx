import { useNavigationContainerRef, useRootNavigationState } from 'expo-router';
import { useEffect } from 'react';
import { CommonActions, type NavigationState, type PartialState } from 'expo-router/react-navigation';

import { TabBar, type Tab } from '@/components/ui';
import { resetFloatingScroll, setFloatingPage, useBarActions } from '@/components/ui/floating';
import { BasketIcon, BookIcon, ForkKnifeIcon, SlidersHorizontalIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { pagesWithAddButton, pagesWithTabBar, stackForTab, tabOf, type TabKey } from '@/lib/tabs';
import { useGroceryCount } from '@/lib/useGroceries';

type StackState = NavigationState;

/** The root layout's stack. Expo Router puts it inside a route of its own (its root slot) when it has one. */
function pageStack(state: NavigationState | PartialState<NavigationState> | undefined): StackState | null {
  if (!state?.routes?.length) return null;
  const only = state.routes.length === 1 ? state.routes[0] : null;
  if (only?.name === '__root' && only.state) return pageStack(only.state as NavigationState);
  return state as StackState;
}

/**
 * The floating tab bar over the whole app, shown on the tabs' pages and the pages opened from them. Choosing a tab
 * resets the one stack of pages to the overview with that tab's page on top (see `src/lib/tabs.ts`).
 */
export function AppTabBar() {
  const { t } = useLanguage();
  const navigation = useNavigationContainerRef();
  // What is still to buy, on the grocery list's icon
  const groceries = useGroceryCount();
  // While a page is selecting, the bar holds what can be done with the selection
  const actions = useBarActions();
  const stack = pageStack(useRootNavigationState());
  const top = stack?.routes[stack.index];
  const visible = Boolean(stack && top && pagesWithTabBar.has(top.name));
  // A page that comes in front starts at its top, so the bar and the add button are expanded again. When the bar is
  // not there (adding a recipe) it slides away; it keeps the tabs it had so they slide with it.
  useEffect(() => {
    setFloatingPage({ bar: visible, add: Boolean(top && pagesWithAddButton.has(top.name)) });
  }, [visible, top]);
  useEffect(() => {
    if (visible) resetFloatingScroll();
  }, [top?.key, visible]);
  if (!stack) return null;

  const items: Tab[] = [
    { key: 'recipes', label: t('tabs.recipes'), icon: ForkKnifeIcon },
    { key: 'cookbooks', label: t('tabs.cookbooks'), icon: BookIcon },
    {
      key: 'groceries',
      label: t('tabs.groceries'),
      icon: BasketIcon,
      badge: groceries || undefined,
    },
    { key: 'settings', label: t('tabs.settings'), icon: SlidersHorizontalIcon },
  ];

  const choose = (key: string) => {
    const current = pageStack(navigation.getRootState());
    if (!current) return;
    const routes = stackForTab(current.routes.slice(0, current.index + 1), key as TabKey);
    if (!routes) return;
    // The router wants the whole state back, not just the pages: the stack as it is with its new pages (it gives a
    // page that is new its key)
    const next = { ...current, index: routes.length - 1, routes, stale: false };
    navigation.dispatch({
      ...CommonActions.reset(next as NavigationState),
      target: current.key,
    });
  };

  return <TabBar tabs={items} selected={tabOf(stack.routes.slice(0, stack.index + 1))} onSelect={choose} visible={visible} actions={visible ? actions : null} />;
}
