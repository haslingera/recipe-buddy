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
  cookbooks: 'cookbooks.title',
  groceries: 'groceries.title',
  settings: 'settings.title',
  'sent-recipes': 'sentList.title',
  credits: 'credits.title',
};

type StackState = { key: string; index: number; routes: { key: string; name: string }[] };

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
    if (!below.length) return [{ title: t('list.title'), onPress: () => router.replace('/') }];
    return below.map((step, index) => {
      const fixed = fixedTitles[step.name];
      return {
        title: titles.get(step.key) ?? (fixed ? t(fixed) : t('common.back')),
        // Back to that page, past every page between: one step back is the nearest
        onPress: () => navigation.dispatch({ type: 'POP', payload: { count: at - index }, target: state?.key }),
      };
    });
  }, [state, route.key, named, t, navigation]);
}
