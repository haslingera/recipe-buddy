import { router, useNavigation, useRoute } from 'expo-router';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';

import type { BackStep } from '@/components/ui';
import { useLanguage } from '@/i18n';

/**
 * The titles pages gave themselves, by their route's key, so a page above them can name them on its back-to line
 * (`BackLine`). A page registers its title while it is open (`usePageTrail`); a tab's own page is named by its tab.
 */
const titles = new Map<string, string>();
const listeners = new Set<() => void>();
let version = 0;

function setTitle(key: string, title: string | null) {
  if (title === null ? !titles.has(key) : titles.get(key) === title) return;
  if (title === null) titles.delete(key);
  else titles.set(key, title);
  version += 1;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// A tab's own page and the other pages with a fixed name, by their route's name in the tab's stack
const fixedTitles: Record<string, string> = {
  index: 'list.title',
  'just-cook': 'justCook.title',
  cookbooks: 'cookbooks.title',
  groceries: 'groceries.title',
  settings: 'settings.title',
  'sent-recipes': 'sentList.title',
  credits: 'credits.title',
};

type StackState = { key: string; index: number; routeNames?: string[]; routes: { key: string; name: string; state?: Partial<StackState> }[] };
type Route = StackState['routes'][number];

/**
 * The page a route stands for on the line: itself, or for the tabs under a page of the root stack (Add recipe, Sign
 * in), the page in front in the tab shown, the one that page was opened from.
 */
function shownPage(route: Route): Route {
  if (route.name !== '(tabs)') return route;
  const tabs = route.state;
  const tab = tabs?.routes?.[tabs.index ?? 0];
  const stack = tab?.state;
  const top = stack?.routes?.[stack.index ?? (stack.routes?.length ?? 1) - 1];
  // A tab not opened yet has no stack of its own: its own page
  return top ?? { key: '', name: tab ? tabAnchors[tab.name] ?? 'index' : 'index' };
}

// A tab's own page and its address
const anchorPaths: Record<string, '/' | '/cookbooks' | '/just-cook' | '/groceries' | '/settings'> = { index: '/', cookbooks: '/cookbooks', 'just-cook': '/just-cook', groceries: '/groceries', settings: '/settings' };

// A tab's group and its own page
const tabAnchors: Record<string, string> = { '(home)': 'index', '(shelf)': 'cookbooks', '(kitchen)': 'just-cook', '(shopping)': 'groceries', '(settings)': 'settings' };

/**
 * The way back from this page, for its `BackLine`: the pages under it in its tab's stack, the nearest last, each named
 * by the title it gave (or its tab's) and leading back to it, however many pages that is. With nothing under it (a page
 * opened from a link with no page to go back to) the way back is the Recipes tab.
 *
 * `title` is this page's own title, which a page opened above it shows; null while it isn't known yet.
 */
export function usePageTrail(title: string | null): BackStep[] {
  const { t } = useLanguage();
  const navigation = useNavigation();
  const route = useRoute();

  useEffect(() => {
    setTitle(route.key, title);
  }, [route.key, title]);
  useEffect(() => () => setTitle(route.key, null), [route.key]);

  const [state, setState] = useState(() => navigation.getState() as StackState | undefined);
  useEffect(
    () =>
      navigation.addListener('state' as never, (event: { data?: { state?: StackState } }) => {
        if (event.data?.state) setState(event.data.state);
        else setState(navigation.getState() as StackState | undefined);
      }),
    [navigation],
  );
  const named = useSyncExternalStore(subscribe, () => version);

  return useMemo(() => {
    void named;
    const routes = state?.routes ?? [];
    const at = routes.findIndex((candidate) => candidate.key === route.key);
    const below = at > 0 ? routes.slice(0, at) : [];
    if (!below.length) {
      // Opened with nothing under it (a reload, a link): its tab's own page, or for a page outside the tabs the recipes
      const anchor = Object.keys(anchorPaths).find((name) => name !== route.name && state?.routeNames?.includes(name)) ?? 'index';
      return [{ title: t(fixedTitles[anchor]), onPress: () => router.replace(anchorPaths[anchor]) }];
    }
    const steps = below.map((step, index) => {
      const page = shownPage(step);
      const fixed = fixedTitles[page.name];
      return {
        name: page.name,
        title: titles.get(page.key) ?? (fixed ? t(fixed) : t('common.back')),
        // Back to that page, past every page between: one step back is the nearest
        onPress: () => navigation.dispatch({ type: 'POP', payload: { count: at - index }, target: state?.key }),
      };
    });
    // The same page twice in a row (the tabs under the tabs, where a page swapped itself for them) is one step: the nearer
    return steps
      .filter((step, index) => !(steps[index + 1]?.name === step.name && steps[index + 1]?.title === step.title))
      .map(({ title, onPress }) => ({ title, onPress }));
  }, [state, route.key, route.name, named, t, navigation]);
}
