/**
 * The places the floating tab bar leads to. Each tab is a group in `src/app/(tabs)/` with its own stack of pages,
 * starting on its own page (`route`). A tab once opened stays mounted while another is shown, so it opens again where
 * it was left (the recipe being cooked), like the tab bars of iOS; choosing the tab already shown goes back to its
 * start. A recipe opens in the tab it is opened from; a cookbook a recipe names opens in Cookbooks (`useOpenCookbook`).
 */
export const tabs = [
  { key: 'recipes', group: '(home)', route: 'index' },
  { key: 'cookbooks', group: '(shelf)', route: 'cookbooks' },
  { key: 'justCook', group: '(kitchen)', route: 'just-cook' },
  { key: 'groceries', group: '(shopping)', route: 'groceries' },
  { key: 'settings', group: '(settings)', route: 'settings' },
] as const satisfies readonly { key: string; group: string; route: string }[];

export type TabKey = (typeof tabs)[number]['key'];

/** Each tab's own page, the start of its stack: no back button and no swipe back. */
export const tabRoutes: ReadonlySet<string> = new Set(tabs.map((tab) => tab.route));

/**
 * Pages that show the tab bar: the tabs' own pages and the pages opened from them. A page for one task (a form, adding
 * a recipe, signing in) or one opened from outside (an invite, a sent recipe) doesn't. Each of these pages leaves room
 * for the bar at its end (`Screen floating`).
 */
export const pagesWithTabBar: ReadonlySet<string> = new Set([
  ...tabRoutes,
  'recipe/[id]',
  'cook/[idea]',
  'cookbook/[id]',
  'sharing',
  'sent-recipes',
  'grocery-suggestions',
  'food-preferences',
  'tags',
  'credits',
  'dev/components',
]);

/**
 * The pages that have an add button beside the tab bar (`FloatingAction`): the button is just there on them, and only
 * leaves for a page without one (Settings). Known from the route, so it doesn't leave and return while a page loads.
 */
export const pagesWithAddButton: ReadonlySet<string> = new Set(['index', 'cookbooks', 'cookbook/[id]']);

/**
 * The tab pages whose add action is the round plus at the end of their docked line on a phone (`DockedLine action`),
 * so the tab bar draws no add button beside itself there; from 640px they have it on the title's line as before.
 */
export const pagesWithLine: ReadonlySet<string> = new Set(['index', 'cookbooks']);

/** Whether the tab bar has an add button beside it on this page, at this width (`compact`: a phone). */
export function hasFloatingAdd(page: string, compact: boolean): boolean {
  return pagesWithAddButton.has(page) && !(compact && pagesWithLine.has(page));
}

type NavState = { key?: string; index?: number; routes?: readonly NavRoute[] };
type NavRoute = { key?: string; name: string; params?: object; state?: NavState };

/** Where the app is: the page in front, and the tab it is in (null for a page over the tabs, like adding a recipe). */
export type Place = {
  tab: TabKey | null;
  /** The page in front, by its route name in its stack (`groceries`, `recipe/[id]`, `add`) */
  page: NavRoute | null;
  /** The tabs navigator's key, to choose a tab */
  tabsKey?: string;
  /** The key of the shown tab's stack, to go back to its start (absent until the tab has rendered once) */
  stackKey?: string;
  /** How many pages the shown tab's stack holds */
  depth: number;
};

function focused(state: NavState | undefined): NavRoute | null {
  if (!state?.routes?.length) return null;
  return state.routes[state.index ?? state.routes.length - 1] ?? null;
}

/** The root stack: Expo Router's root slot holds it. */
function rootStack(root: NavState | undefined): NavState | undefined {
  const only = root?.routes?.length === 1 ? root.routes[0] : null;
  return only?.name === '__root' && only.state ? only.state : root;
}

/**
 * What is in the way of a cookbook in the Cookbooks tab, which keeps the pages it was left with: how many pages are
 * `above` it (or, while it isn't `open` there, above the tab's own page), and the key of the tab's stack to take them
 * from (absent until the tab has a stack).
 */
export function cookbookPlace(root: NavState | undefined, id: string): { stackKey?: string; above: number; open: boolean } {
  const navigator = rootStack(root)?.routes?.find((route) => route.name === '(tabs)')?.state;
  const pages = navigator?.routes?.find((route) => route.name === '(shelf)')?.state;
  const routes = pages?.routes ?? [];
  const at = routes.findIndex((route) => route.name === 'cookbook/[id]' && (route.params as { id?: string } | undefined)?.id === id);
  return { stackKey: pages?.key, above: Math.max(0, routes.length - 1 - Math.max(at, 0)), open: at >= 0 };
}

/** The page a tab shows, or would show when it is chosen; null while it was never opened. */
export function pageOfTab(root: NavState | undefined, key: TabKey): NavRoute | null {
  const { group } = tabs.find((tab) => tab.key === key)!;
  return focused(focused(rootStack(root))?.state?.routes?.find((route) => route.name === group)?.state) ?? null;
}

/** Reads the place from the navigation state of the whole app. */
export function placeOf(root: NavState | undefined): Place {
  const stack = rootStack(root);
  const top = focused(stack);
  if (!top) return { tab: null, page: null, depth: 0 };
  if (top.name !== '(tabs)') return { tab: null, page: top, depth: 0 };
  const navigator = top.state;
  const group: NavRoute = focused(navigator) ?? { name: tabs[0].group };
  const tab = tabs.find((each) => each.group === group.name) ?? tabs[0];
  const pages = group.state;
  const page = focused(pages) ?? { name: tab.route };
  return { tab: tab.key, page, tabsKey: navigator?.key, stackKey: pages?.key, depth: pages?.routes?.length ?? 1 };
}
