// Talks to the browser extension about a recipe it wants saved (docs/features/browser-extension.md, "Saving without the
// form"). Web only: elsewhere there is no `chrome`, and every question is answered with null.
import { trustedExtension } from './browserExtension';
import type { ExtensionHandoff, ExtensionJob } from './extensionHandoff';

type ChromeRuntime = {
  sendMessage: (id: string, message: unknown, reply: (answer: unknown) => void) => void;
  lastError?: unknown;
};

function ask({ extension, job }: ExtensionJob, message: { type: string; [key: string]: unknown }): Promise<unknown> {
  const runtime = (globalThis as unknown as { chrome?: { runtime?: ChromeRuntime } }).chrome?.runtime;
  if (!runtime?.sendMessage) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      runtime.sendMessage(extension, { ...message, job }, (answer) => {
        // Reading lastError tells the browser that no answer was expected too, so it logs no error
        resolve(runtime.lastError ? null : answer);
      });
    } catch {
      resolve(null);
    }
  });
}

/** The page to save, as the extension read it. Null when the extension knows nothing of this job, or gave it out before. */
export async function takeJobPage(job: ExtensionJob): Promise<ExtensionHandoff | null> {
  if (!trustedExtension(job.extension)) return null;
  const answer = (await ask(job, { type: 'recipebuddy:job' })) as Partial<ExtensionHandoff> | null | undefined;
  if (typeof answer?.url !== 'string' || !/^https?:\/\//i.test(answer.url) || typeof answer.page !== 'string') return null;
  return { url: answer.url, page: answer.page };
}

/** Saved, and whether it goes to an account: the popup says so. The tab stays until `jobDone`. */
export const jobSaved = (job: ExtensionJob, recipe: string, account: boolean) => ask(job, { type: 'recipebuddy:saved', recipe, account });

/** Not saved. The extension closes the tab. */
export const jobFailed = (job: ExtensionJob, reason: 'offline' | 'limit' | 'failed') => ask(job, { type: 'recipebuddy:failed', reason });

/** Nothing left to do here, the upload to the account included: the extension closes the tab. */
export const jobDone = (job: ExtensionJob) => ask(job, { type: 'recipebuddy:done' });

/**
 * The person went on from the page to the rest of the app, so the tab is theirs and stays open; the save goes on.
 * `closing`: the page was loaded again or closed, and the save is gone with it.
 */
export const jobLeft = (job: ExtensionJob, closing: boolean) => ask(job, { type: 'recipebuddy:left', closing });
