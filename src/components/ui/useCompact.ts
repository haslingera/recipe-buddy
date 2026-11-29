import { useWindowDimensions } from 'react-native';

import { compactBelow } from '@/theme';

/** True on a phone-sized window, where a page's title is in the navigation bar instead of large in the content. */
export function useCompact(): boolean {
  return useWindowDimensions().width < compactBelow;
}
