// The whole import on the server: fetch the page, read the recipe from its data, or from its text if it has none.
import { recipeFromJsonLd, type ImportedDraft } from './jsonLd';
import { recipeFromText, reviewDraft } from './llm';
import { fetchPage, maxPageBytes, pageImage, pageText, publicUrl, type ImportError } from './page';
import { readPost, socialPlatform } from './social';

/** `reason` is for whoever looks into a failure (the browser's network tab, the hosting logs), not for the app's texts. */
export type ImportResult = { draft: ImportedDraft; sourceUrl: string } | { error: ImportError; reason?: string };

type Env = {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  /** Asked right before the model is: every import that asks it counts toward the daily limit. */
  withinLimit?: () => Promise<boolean>;
  /** The tags already used in the collection, for the model to prefer. */
  knownTags?: string[];
  /**
   * The page as the phone read it (iOS and Android, `src/lib/pageFromPhone.ts`): some sites turn away servers but not
   * a phone. Used in place of fetching the page here; without it, or if it isn't the page, the server reads it itself.
   */
  pageFromPhone?: { html: string; finalUrl: string } | null;
};

/**
 * The model used when `GEMINI_MODEL` is not set. Small and cheap; reading a recipe off a page does not need more.
 * Google closes older models to new keys before it shuts them down (2.5 Flash-Lite answered 404 for a new key), so
 * when the import starts failing with a 404, the error names the model to move to; set it here or in `GEMINI_MODEL`.
 */
export const defaultModel = 'gemini-3.5-flash-lite';

export async function importRecipe(address: string, env: Env): Promise<ImportResult> {
  const knownTags = env.knownTags ?? [];
  const url = publicUrl(address);
  if (!url) return { error: 'invalid_url' };

  const fromPhone = env.pageFromPhone ? phonePage(env.pageFromPhone, url) : null;
  // A post the browser extension read is taken like any page: the person may be logged in, the server isn't
  const platform = fromPhone ? null : socialPlatform(url);
  if (platform) {
    const post = await readPost(platform, url);
    if (!post) return { error: 'no_caption', reason: `${platform} showed no caption for this post` };
    if (!env.GEMINI_API_KEY) return { error: 'no_recipe_in_post', reason: 'GEMINI_API_KEY is not set' };
    if (env.withinLimit && !(await env.withinLimit())) return { error: 'limit' };
    try {
      const fromCaption = await recipeFromText(post.caption, post.imageUrl, { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || defaultModel }, 'post', knownTags);
      return fromCaption ? { draft: fromCaption, sourceUrl: url.toString() } : { error: 'no_recipe_in_post', reason: 'The model found no recipe in the caption' };
    } catch (error) {
      return { error: 'unavailable', reason: error instanceof Error ? error.message : String(error) };
    }
  }

  let page: { html: string; finalUrl: string };
  if (fromPhone) page = fromPhone;
  else {
    try {
      page = await fetchPage(url);
    } catch (error) {
      const kind = typeof error === 'string' ? (error as ImportError) : 'unreachable';
      return { error: kind, ...(kind === 'blocked' ? { reason: `${url.host} turns away the server${env.pageFromPhone === undefined ? '' : ' and the phone'}` } : {}) };
    }
  }

  // The page's own recipe data comes first, as it is exact; the model only tidies and completes it
  const fromData = recipeFromJsonLd(page.html, page.finalUrl);
  if (fromData) {
    const draft = { ...fromData, imageUrl: fromData.imageUrl ?? pageImage(page.html, page.finalUrl) };
    if (!env.GEMINI_API_KEY) return { draft, sourceUrl: page.finalUrl };
    if (env.withinLimit && !(await env.withinLimit())) return { error: 'limit' };
    try {
      const reviewed = await reviewDraft(draft, { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || defaultModel }, knownTags);
      return { draft: reviewed ?? draft, sourceUrl: page.finalUrl };
    } catch (error) {
      // The page's data is a recipe as it is: better than no recipe because the model can't be reached
      console.warn(`Import of ${page.finalUrl} without the model: ${error instanceof Error ? error.message : String(error)}`);
      return { draft, sourceUrl: page.finalUrl };
    }
  }

  if (!env.GEMINI_API_KEY) return { error: 'no_recipe', reason: 'No JSON-LD recipe, and GEMINI_API_KEY is not set' };
  if (env.withinLimit && !(await env.withinLimit())) return { error: 'limit' };
  try {
    const fromText = await recipeFromText(
      pageText(page.html),
      pageImage(page.html, page.finalUrl),
      { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || defaultModel },
      'page',
      knownTags,
    );
    return fromText ? { draft: fromText, sourceUrl: page.finalUrl } : { error: 'no_recipe', reason: 'The model found no recipe in the text' };
  } catch (error) {
    return { error: 'unavailable', reason: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * The page the phone sent, if it can be taken: its address public, of the same site as the link (a redirect may change
 * the path, not the site), and not too big. Its HTML is read like a fetched page's; nothing else is trusted from it.
 */
export function phonePage(sent: { html: string; finalUrl: string }, url: URL): { html: string; finalUrl: string } | null {
  const finalUrl = publicUrl(sent.finalUrl);
  const site = (host: string) => host.toLowerCase().replace(/^www\./, '');
  if (!finalUrl || site(finalUrl.hostname) !== site(url.hostname)) return null;
  if (!sent.html || sent.html.length > maxPageBytes) return null;
  return { html: sent.html, finalUrl: finalUrl.toString() };
}

/** What the app sent as `page`, checked for its shape: `{ html, finalUrl }` strings, or null. */
export function sentPage(value: unknown): { html: string; finalUrl: string } | null {
  if (!value || typeof value !== 'object') return null;
  const { html, finalUrl } = value as { html?: unknown; finalUrl?: unknown };
  return typeof html === 'string' && typeof finalUrl === 'string' ? { html, finalUrl } : null;
}

/** The collection's tags the app sends along, checked: at most 60 short strings. */
export function tagList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((tag): tag is string => typeof tag === 'string' && tag.length <= 40).slice(0, 60) : [];
}
