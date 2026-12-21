// The extension's service worker: the hat on the icon, which fills with honey on a page with a recipe
// once "Yes, please." was pressed in the popup, the entry in the icon's menu that turns it off again, and the answer to
// the app when it asks whether the extension is installed (src/lib/browserExtension.web.ts).
import { recipeFromJsonLd } from '../../src/lib/recipeImport/jsonLd';
import { readRecipeData } from './readPage';

const everySite = { origins: ['<all_urls>'] };
// From the extension's root: a path without the slash would be looked for beside this script
const outline = { 16: '/icons/icon-outline-16.png', 32: '/icons/icon-outline-32.png' };
const filled = { 16: '/icons/icon-16.png', 32: '/icons/icon-32.png' };

// There is no setting beside the permission: on while Chrome lets the extension look at every page, off without
const marking = () => chrome.permissions.contains(everySite);

/** Some sites put their recipe data in with JavaScript, after the page has loaded: a second look this much later. */
const secondLook = 2000;

/** The same reading as the popup's, so the hat never fills where the popup then finds no recipe. */
async function mark(tabId: number, again = true) {
  try {
    const [read] = await chrome.scripting.executeScript({ target: { tabId }, func: readRecipeData });
    const found = Boolean(read?.result && recipeFromJsonLd(read.result, 'https://example.com/'));
    await chrome.action.setIcon({ tabId, path: found ? filled : outline });
    // It may have been turned off by then, which the empty hats already show
    if (!found && again) setTimeout(async () => (await marking()) && mark(tabId, false), secondLook);
  } catch {
    // Chrome's own pages can't be looked at, and the tab may be gone by now: the outline is right for both
  }
}

chrome.tabs.onUpdated.addListener(async (tabId, change) => {
  if (change.status === 'complete' && (await marking())) await mark(tabId);
});

// Right-clicking the icon: the entry is there only while there is something to turn off
const stop = 'stop';
chrome.runtime.onInstalled.addListener(async () => {
  const visible = await marking();
  chrome.contextMenus.removeAll(() => chrome.contextMenus.create({ id: stop, title: chrome.i18n.getMessage(stop), contexts: ['action'], visible }));
});
chrome.contextMenus.onClicked.addListener(({ menuItemId }) => {
  if (menuItemId === stop) void chrome.permissions.remove(everySite);
});
const offerStop = async () => chrome.contextMenus.update(stop, { visible: await marking() });

chrome.permissions.onAdded.addListener(async () => {
  void offerStop();
  if (!(await marking())) return;
  for (const { id } of await chrome.tabs.query({})) if (id !== undefined) void mark(id);
});

chrome.permissions.onRemoved.addListener(async () => {
  void offerStop();
  if (await marking()) return;
  for (const { id } of await chrome.tabs.query({})) if (id !== undefined) chrome.action.setIcon({ tabId: id, path: outline }).catch(() => {});
});

// Only the app may ask (`externally_connectable` in the manifest)
chrome.runtime.onMessageExternal.addListener((message, _sender, reply) => {
  if ((message as { type?: unknown } | null)?.type === 'recipebuddy:hello') reply({ ok: true });
});
