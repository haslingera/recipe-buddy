import { useNavigationContainerRef, useRootNavigationState } from 'expo-router';
import { useCallback, useEffect } from 'react';
import { CommonActions, type NavigationState, type PartialState } from 'expo-router/react-navigation';

import { TabBar, TimerChips, type Tab } from '@/components/ui';
import { resetFloatingScroll, setFloatingChips, setFloatingPage, useBarActions } from '@/components/ui/floating';
import { BasketIcon, BookIcon, ForkKnifeIcon, SlidersHorizontalIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { setStepTarget } from '@/lib/stepTarget';
import { onTimerAlertOpened } from '@/lib/timerAlerts';
import { useTimerAlarm } from '@/lib/timerAlarm';
import { byStep, formatLeft, isDone, progress, remaining, useNow, useTimers, useTimersInView } from '@/lib/timers';
import { leftPlace, pagesWithAddButton, pagesWithTabBar, stackForTab, tabOf, type TabKey, type TabPlaces } from '@/lib/tabs';
import { useGroceryCount } from '@/lib/useGroceries';

type StackState = NavigationState;

// Where each tab was left, to open it there again (kept while the app runs)
const places: TabPlaces<{ name: string; params?: object }> = {};

function remember(routes: readonly { name: string; params?: object }[]) {
  const left = leftPlace(routes);
  if (left.routes) places[left.tab] = left.routes;
  else delete places[left.tab];
}

type Navigation = ReturnType<typeof useNavigationContainerRef>;

/** Puts these pages in the one stack, keeping the overview it has. */
function show(navigation: Navigation, current: StackState, routes: object[]) {
  // The router wants the whole state back, not just the pages: the stack as it is with its new pages (it gives a
  // page that is new its key)
  const next = { ...current, index: routes.length - 1, routes, stale: false };
  navigation.dispatch({
    ...CommonActions.reset(next as NavigationState),
    target: current.key,
  });
}

/**
 * Opens a recipe at a step, from anywhere (a timer's chip or notification): on the Recipes tab over the overview, the
 * page being left remembered like a tab change. On the recipe's own page it only scrolls there.
 */
export function useOpenRecipeAt() {
  const navigation = useNavigationContainerRef();
  return useCallback(
    (recipeId: string, step: number) => {
      setStepTarget(recipeId, step);
      const current = pageStack(navigation.getRootState());
      if (!current) return;
      const routes = current.routes.slice(0, current.index + 1);
      const top = routes[routes.length - 1];
      if (top?.name === 'recipe/[id]' && (top.params as { id?: string } | undefined)?.id === recipeId) return;
      if (tabOf(routes) !== 'recipes') remember(routes);
      const home = routes[0]?.name === 'index' ? routes[0] : { name: 'index' };
      show(navigation, current, [home, { name: 'recipe/[id]', params: { id: recipeId } }]);
    },
    [navigation],
  );
}

/** The root layout's stack. Expo Router puts it inside a route of its own (its root slot) when it has one. */
function pageStack(state: NavigationState | PartialState<NavigationState> | undefined): StackState | null {
  if (!state?.routes?.length) return null;
  const only = state.routes.length === 1 ? state.routes[0] : null;
  if (only?.name === '__root' && only.state) return pageStack(only.state as NavigationState);
  return state as StackState;
}

/**
 * The floating tab bar over the whole app, shown on the tabs' pages and the pages opened from them. Choosing a tab
 * resets the one stack of pages to the overview with that tab's pages on top: where it was left, or its own page when
 * it is the tab already shown (see `src/lib/tabs.ts`).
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
  // Timers: ringing while the app is open, a notification tapped opening its step, and the timers not in view as chips
  useTimerAlarm((timer) => t('cook.webTitle', { title: timer.recipeTitle }));
  const openRecipeAt = useOpenRecipeAt();
  useEffect(() => onTimerAlertOpened(({ recipeId, step }) => openRecipeAt(recipeId, step)), [openRecipeAt]);
  const timers = useTimers();
  const inView = useTimersInView();
  const now = useNow(timers.some((timer) => timer.endsAt !== null));
  const chips = visible ? byStep(timers.filter((timer) => !inView.has(timer.id))) : [];
  useEffect(() => {
    setFloatingChips(chips.length > 0);
  }, [chips.length]);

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
    const shown = current.routes.slice(0, current.index + 1);
    const routes = stackForTab(shown, key as TabKey, places);
    if (!routes) return;
    // Another tab: where this one was left opens again next time. The same tab goes to its start and forgets it
    if (tabOf(shown) === key) delete places[key as TabKey];
    else remember(shown);
    show(navigation, current, routes);
  };

  return (
    <TabBar
      tabs={items}
      selected={tabOf(stack.routes.slice(0, stack.index + 1))}
      onSelect={choose}
      visible={visible}
      actions={visible ? actions : null}
      // Always there, so the last chip can sink away instead of vanishing with the row
      above={
        <TimerChips
          chips={chips.map((timer) => {
            const done = isDone(timer, now);
            const left = formatLeft(remaining(timer, now));
            return {
              key: timer.id,
              label: t('cook.chip', { number: timer.step + 1, left: done ? t('cook.checkNow') : left }),
              accessibilityLabel: done
                ? t('cook.chipUp', { title: timer.recipeTitle, number: timer.step + 1 })
                : t('cook.chipLabel', { title: timer.recipeTitle, number: timer.step + 1, left }),
              progress: progress(timer, now),
              done,
              onPress: () => openRecipeAt(timer.recipeId, timer.step),
            };
          })}
        />
      }
    />
  );
}
