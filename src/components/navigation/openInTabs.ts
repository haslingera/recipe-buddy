import { router, type Href } from 'expo-router';

/**
 * From a page over the tabs (adding a recipe, the form, an invite, a sent recipe): closes it, and any under it, then
 * opens `href` in the tabs, in the tab it belongs to (a recipe in the tab that was shown). Replacing the page with a
 * tab's page instead would put a second set of tabs over the first. Only for those pages: in a tab it would empty the
 * tab's own stack.
 */
export function openInTabs(href: Href) {
  if (router.canDismiss()) router.dismissAll();
  router.navigate(href);
}
