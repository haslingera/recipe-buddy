import { createContext, useContext } from 'react';

/**
 * The room for a page's blocks, on a page whose blocks are measured (`Screen shrinkingTitle`, a tab's own page), so they
 * can't simply grow into it; `null` elsewhere, where they can. `height`: the scroll view's height less the page's top
 * and end room. `drawing`: where an empty state's drawing has its middle, from the room's top: the same on every tab
 * (it leaves out what docks at the bottom of one tab and not another), so switching tabs the drawing stays where it is
 * and only the words under it change. `known` is false until the page has its height: what is placed by the room isn't
 * shown until then, or it would be seen at the page's top first and then jump to its place.
 */
export type PageRoomSize = { height: number; drawing: number; known: boolean };

export const PageRoom = createContext<PageRoomSize | null>(null);

export const usePageRoom = () => useContext(PageRoom);
