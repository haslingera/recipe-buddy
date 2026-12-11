import { useSyncExternalStore } from 'react';
import { Dimensions } from 'react-native';

import { compactBelow } from '@/theme';

function subscribe(listener: () => void) {
  const subscription = Dimensions.addEventListener('change', listener);
  return () => subscription.remove();
}

const width = () => Dimensions.get('window').width;
const compact = () => width() < compactBelow;

/**
 * The window's width. Unlike `useWindowDimensions` it renders again only when the width changes, not the height: a
 * phone's keyboard makes a browser's window shorter, which would otherwise render every page in the stack again.
 */
export function useWindowWidth(): number {
  return useSyncExternalStore(subscribe, width, width);
}

/** True on a phone-sized window, where a page's title is in the navigation bar instead of large in the content. */
export function useCompact(): boolean {
  return useSyncExternalStore(subscribe, compact, compact);
}
