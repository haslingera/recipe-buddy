import { Platform } from 'react-native';

/**
 * Spread onto the scroll view that is a whole page. On the web, where there is a mouse, the browser's scrollbar is
 * hidden there and `PageScrollbar` floats one over the sheet (see WebStyles), so the page's content is in the same
 * place on every page and the sheet reaches the window's sides.
 * dataSet is a React Native Web prop missing from the React Native types, hence the cast.
 */
export const pageScroll = Platform.OS === 'web' ? ({ dataSet: { pageScroll: 'true' } } as object) : {};
