import { router, useNavigationContainerRef, useRootNavigationState } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform } from 'react-native';
import { CommonActions, StackActions } from 'expo-router/react-navigation';

import { TabBar, TimerChips, useCompact, type Tab } from '@/components/ui';
import { setFloatingChips, setFloatingPage, showTabs, useBarActions } from '@/components/ui/floating';
import {
  BasketFilledIcon,
  BasketIcon,
  BookFilledIcon,
  BookIcon,
  ForkKnifeFilledIcon,
  ForkKnifeIcon,
  PotFilledIcon,
  PotIcon,
  SlidersFilledIcon,
  SlidersHorizontalIcon,
} from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { useJustCookOn } from '@/lib/beta';
import { ideaOfRecipeId } from '@/lib/justCook/ideas';
import { changeSession } from '@/lib/justCook/session';
import { setStepTarget } from '@/lib/stepTarget';
import { onTimerAlertOpened } from '@/lib/timerAlerts';
import { useTimerAlarm } from '@/lib/timerAlarm';
import { byStep, formatLeft, isDone, progress, remaining, useTimerNow, useTimers, useTimersInView } from '@/lib/timers';
import { hasFloatingAdd, pageOfTab, pagesWithTabBar, placeOf, tabs, type Place, type TabKey } from '@/lib/tabs';
import { useGroceryCount } from '@/lib/useGroceries';

type Navigation = ReturnType<typeof useNavigationContainerRef>;

/** Shows a tab: where it was left, as it stayed mounted. */
function showTab(navigation: Navigation, place: Place, key: TabKey) {
  const group = tabs.find((tab) => tab.key === key)!.group;
  navigation.dispatch({ ...CommonActions.navigate({ name: group }), ...(place.tabsKey ? { target: place.tabsKey } : {}) });
}

/**
 * Opens a recipe at a step, from anywhere (a timer's chip or notification): in the Recipes tab, over the overview.
 * When that recipe is already in front, in any tab, it only scrolls to the step.
 */
export function useOpenRecipeAt() {
  const navigation = useNavigationContainerRef();
  return useCallback(
    (recipeId: string, step: number) => {
      setStepTarget(recipeId, step);
      const place = placeOf(navigation.getRootState());
      const top = place.page;
      // That recipe in front, in whichever tab: it only scrolls there
      if (place.tab && top?.name === 'recipe/[id]' && (top.params as { id?: string } | undefined)?.id === recipeId) return;
      // An idea of Just cook that is being cooked: its own page, in its own tab
      const idea = ideaOfRecipeId(recipeId);
      const inKitchen = pageOfTab(navigation.getRootState(), 'justCook');
      if (idea && place.tab && inKitchen?.name === 'cook/[idea]' && (inKitchen.params as { idea?: string } | undefined)?.idea === idea) {
        // Open there already, in front or behind another tab
        if (place.tab !== 'justCook') showTab(navigation, place, 'justCook');
        return;
      }
      // A page over the tabs (the form) is left first, so the recipe opens in the tabs rather than over it
      if (!place.tab && router.canDismiss()) router.dismissAll();
      if (idea) router.push({ pathname: '/(tabs)/(kitchen)/cook/[idea]', params: { idea } });
      else router.push({ pathname: '/(tabs)/(home)/recipe/[id]', params: { id: recipeId } });
    },
    [navigation],
  );
}

/**
 * The tab bar over the whole app, shown on the tabs' pages and the pages opened from them. Choosing a tab
 * shows it where it was left; choosing the tab already shown goes back to its start (see `src/lib/tabs.ts`).
 */
export function AppTabBar() {
  const { t } = useLanguage();
  const navigation = useNavigationContainerRef();
  // What is still to buy, on the grocery list's icon
  const groceries = useGroceryCount();
  // While a page is selecting, the bar holds what can be done with the selection
  const actions = useBarActions();
  const place = placeOf(useRootNavigationState());
  const top = place.page;
  const visible = Boolean(place.tab && top && pagesWithTabBar.has(top.name));
  // A page that comes in front has the tabs, wherever it is scrolled to. When the bar is
  // not there (adding a recipe) it slides away; it keeps the tabs it had so they slide with it.
  const compact = useCompact();
  useEffect(() => {
    setFloatingPage({ bar: visible, add: Boolean(top && hasFloatingAdd(top.name, compact)) });
  }, [visible, top, compact]);
  useEffect(() => {
    if (visible) showTabs();
  }, [top?.key, visible]);
  // Timers: ringing while the app is open, a notification tapped opening its step, and the timers not in view as chips
  useTimerAlarm((timer) => t('cook.webTitle', { title: timer.recipeTitle }));
  const openRecipeAt = useOpenRecipeAt();
  useEffect(() => onTimerAlertOpened(({ recipeId, step }) => openRecipeAt(recipeId, step)), [openRecipeAt]);
  const timers = useTimers();
  const inView = useTimersInView();
  const chips = useMemo(() => (visible ? byStep(timers.filter((timer) => !inView.has(timer.id))) : []), [visible, timers, inView]);
  // Only for the timers shown here: one in view on its page doesn't render the bar with it
  const now = useTimerNow(chips);
  useEffect(() => {
    setFloatingChips(chips.length > 0);
  }, [chips.length]);

  // While a page over the tabs is in front the bar is away, and keeps the tab it had so it slides with it
  const [shownTab, setShownTab] = useState<TabKey>('recipes');
  if (place.tab && place.tab !== shownTab) setShownTab(place.tab);

  // Turned on in Settings › Beta. While it is in front it has its tab either way (opened by its address)
  const justCook = useJustCookOn() || place.tab === 'justCook';
  // The same while nothing in them changes, so the bar's tabs that stay as they are don't render as it does
  const items = useMemo((): Tab[] => [
    { key: 'recipes', label: t('tabs.recipes'), icon: ForkKnifeIcon, selectedIcon: ForkKnifeFilledIcon },
    { key: 'cookbooks', label: t('tabs.cookbooks'), icon: BookIcon, selectedIcon: BookFilledIcon },
    ...(justCook ? [{ key: 'justCook', label: t('tabs.justCook'), icon: PotIcon, selectedIcon: PotFilledIcon }] : []),
    {
      key: 'groceries',
      label: t('tabs.groceries'),
      icon: BasketIcon,
      selectedIcon: BasketFilledIcon,
      badge: groceries || undefined,
    },
    { key: 'settings', label: t('tabs.settings'), icon: SlidersHorizontalIcon, selectedIcon: SlidersFilledIcon },
  ], [t, groceries, justCook]);

  const choose = useCallback((key: string) => {
    const now = placeOf(navigation.getRootState());
    // The tab already shown goes back to its start
    if (now.tab === key) {
      if (now.depth > 1 && now.stackKey) navigation.dispatch({ ...StackActions.popToTop(), target: now.stackKey });
      // Just cook's start is its first step, with what is chosen still there
      else if (key === 'justCook') changeSession({ step: 'home' });
      return;
    }
    showTab(navigation, now, key as TabKey);
  }, [navigation]);

  if (!top) return null;

  return (
    <TabBar
      tabs={items}
      selected={place.tab ?? shownTab}
      page={place.page?.key}
      onSelect={choose}
      visible={visible}
      // Only once a tab page's title has done its shrinking, so the two never move together (`awayFrom` in tabsAway.ts)
      // Not in a browser: there the tabs stay, as the browser's own address bar does (the owner)
      hideOnScroll={Platform.OS !== 'web'}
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
