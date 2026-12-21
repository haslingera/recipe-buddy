// The extension's service worker: the hat on the icon, which fills with honey on a page with a recipe
// once "Yes, please." was pressed in the popup, the entry in the icon's menu that turns it off again, the recipes saved
// behind the page, and the answers to the app (src/lib/browserExtension.web.ts, src/lib/extensionJob.ts).
import { encodeJob } from '../../src/lib/extensionHandoff';
import { recipeFromJsonLd } from '../../src/lib/recipeImport/jsonLd';
import { appUrl, badgeColor, badgeTextColor } from './built';
import { allJobs, isFailure, jobKey, type Job, type SaveRequest, type SeenRequest } from './jobs';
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

// ---------- Saving behind the page (docs/features/browser-extension.md, "Saving without the form") ----------

/** The app's tab has this long; an import takes up to a minute at worst. */
const patience = 3;

// One change after the other, as each reads what the last one wrote
let queue: Promise<unknown> = Promise.resolve();
function inTurn<Result>(work: () => Promise<Result>): Promise<Result> {
  const next = queue.then(work);
  queue = next.catch(() => {});
  return next;
}

const jobOf = async (id: string) => (await chrome.storage.session.get(jobKey(id)))[jobKey(id)] as Job | undefined;
const keep = (job: Job) => chrome.storage.session.set({ [jobKey(job.id)]: job });
const forget = (id: string) => chrome.storage.session.remove(jobKey(id));

/** The "!" on the icon, until every save that failed has been seen in the popup. */
async function badge() {
  const failed = (await allJobs()).some((job) => isFailure(job.state));
  await chrome.action.setBadgeText({ text: failed ? '!' : '' });
}
void chrome.action.setBadgeBackgroundColor({ color: badgeColor });
void chrome.action.setBadgeTextColor({ color: badgeTextColor });

/** Ends the job's work: its tab closes and nothing waits for it any more. */
async function closeTab(job: Job) {
  await chrome.alarms.clear(job.id);
  if (job.tab !== undefined && !job.kept) await chrome.tabs.remove(job.tab).catch(() => {});
}

/** The app's tab has nothing left to do for a saved job. */
async function finish(job: Job) {
  const { tab: _tab, kept: _kept, ...rest } = job;
  if (job.left) await forget(job.id);
  else await keep(rest);
  await closeTab(job);
}

/** The recipe page is gone or loaded again: "Saved" is no longer said of it, once the app's tab is done too. */
async function leave(job: Job) {
  if (job.state !== 'saved' && job.state !== 'local') return;
  if (job.tab === undefined) await forget(job.id);
  else await keep({ ...job, left: true });
}

async function fail(job: Job, state: 'failed' | 'offline' | 'limit') {
  const { tab: _tab, kept: _kept, ...rest } = job;
  await keep({ ...rest, state });
  await closeTab(job);
  await badge();
}

async function save({ from, page, shown }: SaveRequest) {
  const job: Job = { id: crypto.randomUUID(), from, page, shown, state: 'saving' };
  // The popup shows it at once, whatever the tab takes to open
  await keep(job);
  if (!navigator.onLine) {
    await fail(job, 'offline');
    return;
  }
  try {
    const tab = await chrome.tabs.create({ url: `${appUrl}/extension-save${encodeJob({ extension: chrome.runtime.id, job: job.id })}`, active: false });
    await keep({ ...job, tab: tab.id });
    await chrome.alarms.create(job.id, { delayInMinutes: patience });
  } catch {
    await fail(job, 'failed');
  }
}

chrome.runtime.onMessage.addListener((message, _sender, reply) => {
  const request = message as SaveRequest | SeenRequest;
  if (request.type === 'save') {
    inTurn(() => save(request)).then(() => reply(true), () => reply(false));
    return true;
  }
  if (request.type === 'seen') void inTurn(async () => {
    await forget(request.id);
    await badge();
  });
  return false;
});

chrome.alarms.onAlarm.addListener(({ name }) => void inTurn(async () => {
  const job = await jobOf(name);
  if (job?.state === 'saving') await fail(job, 'failed');
  else if (job) await finish(job);
}));

chrome.tabs.onRemoved.addListener((tabId) => void inTurn(async () => {
  for (const job of await allJobs()) {
    // The app's tab was closed before it was done
    if (job.tab === tabId && job.state === 'saving') await fail(job, 'failed');
    // It was saved, and only its upload to the account was still going on
    else if (job.tab === tabId) await finish({ ...job, kept: true });
    else if (job.from === tabId) await leave(job);
  }
}));

// "Saved" is said of the page until it is loaded again: then the recipe can be saved again
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status !== 'loading') return;
  void inTurn(async () => {
    for (const job of await allJobs()) if (job.from === tabId) await leave(job);
  });
});

type FromApp = { type?: unknown; job?: unknown; recipe?: unknown; account?: unknown; reason?: unknown; closing?: unknown };

/** What the app's tab says about its job. Any other tab, or a job already done, gets no answer to work with. */
async function answer(message: FromApp, tabId: number | undefined): Promise<unknown> {
  const job = typeof message.job === 'string' ? await jobOf(message.job) : undefined;
  if (!job || tabId === undefined || job.tab !== tabId) return null;
  if (message.type === 'recipebuddy:job') {
    if (job.given) {
      // Asked a second time, so its import is gone, and the tab is the person's now
      await fail({ ...job, kept: true }, 'failed');
      return null;
    }
    await keep({ ...job, given: true });
    return { url: job.page.url, page: job.page.html };
  }
  if (message.type === 'recipebuddy:saved' && job.state === 'saving') {
    await keep({ ...job, page: { ...job.page, html: '' }, state: message.account === true ? 'saved' : 'local', recipe: typeof message.recipe === 'string' ? message.recipe : undefined });
  }
  if (message.type === 'recipebuddy:failed' && job.state === 'saving') {
    await fail(job, message.reason === 'offline' || message.reason === 'limit' ? message.reason : 'failed');
  }
  if (message.type === 'recipebuddy:done') {
    await finish(job);
  }
  if (message.type === 'recipebuddy:left') {
    // Loaded again or closed halfway, nobody is saving any more; otherwise the save goes on in a tab that now stays
    if (message.closing !== true) await keep({ ...job, kept: true });
    else if (job.state === 'saving') await fail({ ...job, kept: true }, 'failed');
    else await finish({ ...job, kept: true });
  }
  return { ok: true };
}

// Only the app may ask (`externally_connectable` in the manifest)
chrome.runtime.onMessageExternal.addListener((message, sender, reply) => {
  const said = (message ?? {}) as FromApp;
  if (said.type === 'recipebuddy:hello') {
    reply({ ok: true });
    return;
  }
  inTurn(() => answer(said, sender.tab?.id)).then(reply, () => reply(null));
  // Answered later
  return true;
});
