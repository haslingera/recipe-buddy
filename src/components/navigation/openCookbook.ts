import { router, useNavigationContainerRef } from 'expo-router';
import { StackActions } from 'expo-router/react-navigation';
import { useCallback } from 'react';

import { cookbookPlace } from '@/lib/tabs';

/**
 * Opens a cookbook from a page that isn't above it (a recipe naming its cookbooks): in the Cookbooks tab, right over
 * the list of cookbooks, whatever tab it is opened from. The back-to line is made of the pages under a page and says
 * where it belongs ("Cookbooks"), not how one got there ("My recipes › Butter bean curry"). A cookbook already
 * open in that tab is gone back to; anything else open over the list makes room for it.
 */
export function useOpenCookbook() {
  const navigation = useNavigationContainerRef();
  return useCallback(
    (id: string) => {
      const { stackKey, above, open } = cookbookPlace(navigation.getRootState(), id);
      if (stackKey && above > 0) navigation.dispatch({ ...StackActions.pop(above), target: stackKey });
      const href = { pathname: '/(tabs)/(shelf)/cookbook/[id]', params: { id } } as const;
      if (open) router.navigate(href);
      // With the list of cookbooks under it also when the tab hasn't been opened yet
      else router.push(href, { withAnchor: true });
    },
    [navigation],
  );
}
