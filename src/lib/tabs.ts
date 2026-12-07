/**
 * The places the floating tab bar leads to, each the name of its page in the root stack. There is one stack, not one
 * per tab: choosing a tab resets it to the overview with that tab's page on top (just the overview for Recipes), so
 * a link like /recipe/123 opens the same way from anywhere and back always leads home.
 */
export const tabs = [
  { key: 'recipes', route: 'index' },
  { key: 'cookbooks', route: 'cookbooks' },
  { key: 'groceries', route: 'groceries' },
  { key: 'settings', route: 'settings' },
] as const satisfies readonly { key: string; route: string }[];

export type TabKey = (typeof tabs)[number]['key'];

/** Tab pages: no back button and no swipe back, and they appear at once, as switching tabs isn't going deeper. */
export const tabRoutes: ReadonlySet<string> = new Set(tabs.map((tab) => tab.route));

/**
 * Pages that show the tab bar: the tabs' own pages and the pages opened from them. A page for one task (a form, adding
 * a recipe, signing in) or one opened from outside (an invite, a sent recipe) doesn't. Each of these pages leaves room
 * for the bar at its end (`Screen floating`).
 */
export const pagesWithTabBar: ReadonlySet<string> = new Set([
  ...tabRoutes,
  'recipe/[id]',
  'cookbook/[id]',
  'sharing',
  'sent-recipes',
  'grocery-suggestions',
  'credits',
  'dev/components',
]);

/**
 * The pages that have an add button beside the tab bar (`FloatingAction`): the button is just there on them, and only
 * leaves for a page without one (Settings). Known from the route, so it doesn't leave and return while a page loads.
 */
export const pagesWithAddButton: ReadonlySet<string> = new Set(['index', 'cookbooks', 'groceries', 'cookbook/[id]']);

type StackRoute = { name: string };

/** The tab a stack of pages belongs to: the last tab page in it, or Recipes when there is none (a recipe opened by link). */
export function tabOf(routes: readonly StackRoute[]): TabKey {
  for (let index = routes.length - 1; index >= 0; index--) {
    const tab = tabs.find((candidate) => candidate.route === routes[index].name);
    if (tab) return tab.key;
  }
  return 'recipes';
}

/**
 * The stack after choosing a tab: the overview (the same one, if it is there, so it keeps its place) and the tab's page
 * on top, the one already open if there is one. Returns null when that tab's page is already on top.
 */
export function stackForTab<Route extends StackRoute>(
  routes: readonly Route[],
  key: TabKey,
): (Route | { name: string })[] | null {
  const route = tabs.find((tab) => tab.key === key)!.route;
  if (routes[routes.length - 1]?.name === route) return null;
  const home = routes[0]?.name === 'index' ? routes[0] : { name: 'index' };
  if (route === 'index') return [home];
  return [home, routes.find((other) => other.name === route) ?? { name: route }];
}
