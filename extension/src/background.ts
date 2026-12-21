// The extension's service worker: the hat on the icon, which fills with honey on a page with a recipe
// while "Mark pages with a recipe" is on, and the answer to the
// app when it asks whether the extension is installed (src/lib/browserExtension.web.ts).
import { hasRecipeData } from './readPage';

const everySite = { origins: ['<all_urls>'] };
// From the extension's root: a path without the slash would be looked for beside this script
const outline = { 16: '/icons/icon-outline-16.png', 32: '/icons/icon-outline-32.png' };
const filled = { 16: '/icons/icon-16.png', 32: '/icons/icon-32.png' };

// The switch is the permission itself: on while Chrome lets the extension look at every page, off without
const marking = () => chrome.permissions.contains(everySite);

async function mark(tabId: number) {
  try {
    const [read] = await chrome.scripting.executeScript({ target: { tabId }, func: hasRecipeData });
    await chrome.action.setIcon({ tabId, path: read?.result ? filled : outline });
  } catch {
    // Chrome's own pages can't be looked at, and the tab may be gone by now: the outline is right for both
  }
}

chrome.tabs.onUpdated.addListener(async (tabId, change) => {
  if (change.status === 'complete' && (await marking())) await mark(tabId);
});

chrome.permissions.onAdded.addListener(async () => {
  if (!(await marking())) return;
  for (const { id } of await chrome.tabs.query({})) if (id !== undefined) void mark(id);
});

chrome.permissions.onRemoved.addListener(async () => {
  if (await marking()) return;
  for (const { id } of await chrome.tabs.query({})) if (id !== undefined) chrome.action.setIcon({ tabId: id, path: outline }).catch(() => {});
});

// Only the app may ask (`externally_connectable` in the manifest)
chrome.runtime.onMessageExternal.addListener((message, _sender, reply) => {
  if ((message as { type?: unknown } | null)?.type === 'recipebuddy:hello') reply({ ok: true });
});
