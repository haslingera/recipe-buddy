import { Platform } from 'react-native';

/**
 * Spread onto the scroll view that is a whole page. On the web it keeps the scrollbar's room free even when the page
 * doesn't scroll (see WebStyles); without that, the centered content moves sideways between a short and a long page.
 * dataSet is a React Native Web prop missing from the React Native types, hence the cast.
 */
export const pageScroll = Platform.OS === 'web' ? ({ dataSet: { pageScroll: 'true' } } as object) : {};
