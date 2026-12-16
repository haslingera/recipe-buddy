import { createContext, useContext } from 'react';

/**
 * How tall the room for a page's blocks is (the scroll view's height less the page's top and end room), on a page whose
 * blocks are measured (`Screen shrinkingTitle`), so they can't simply grow into it; `null` elsewhere, where they can.
 */
export const PageRoom = createContext<number | null>(null);

export const usePageRoom = () => useContext(PageRoom);
