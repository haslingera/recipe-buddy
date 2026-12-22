// The recipes being saved, or just saved, without the review form: kept by the service worker in the browser's session
// storage, so the popup can be closed and opened again meanwhile. Only the service worker changes them.
import type { ReadPage } from './readPage';

/** What the popup shows of the recipe: its title, site and picture. */
export type Shown = { title: string; site: string; photo: string | null };

export type Outcome = 'saved' | 'local' | 'failed' | 'offline' | 'limit';

export type Job = {
  id: string;
  /** The tab the recipe was read in. */
  from: number;
  page: ReadPage;
  shown: Shown;
  state: 'saving' | Outcome;
  /** The app's tab doing the work, until it is done. */
  tab?: number;
  /** The app has fetched the page: it is given out once. */
  given?: boolean;
  /** The person went on using the app's tab: it is theirs, and stays open. */
  kept?: boolean;
  /** The recipe page was loaded again or closed since it was saved: nothing asks for the job any more once its tab is done. */
  left?: boolean;
  /** The saved recipe, to open it. */
  recipe?: string;
};

export type SaveRequest = { type: 'save'; from: number; page: ReadPage; shown: Shown };
/** The popup has shown how it went. */
export type SeenRequest = { type: 'seen'; id: string };

export const jobKey = (id: string) => `job:${id}`;
export const isFailure = (state: Job['state']) => state === 'failed' || state === 'offline' || state === 'limit';

export async function allJobs(): Promise<Job[]> {
  return Object.entries(await chrome.storage.session.get(null)).flatMap(([key, value]) => (key.startsWith('job:') ? [value as Job] : []));
}
