// The whole import on the server: fetch the page, read the recipe from its data, or from its text if it has none. The
// browser extension sends the page as the browser saw it (`sentPage`), so the server reads that instead of fetching.
import { recipeFromJsonLd, type ImportedDraft } from './jsonLd';
import { recipeFromText, reviewDraft } from './llm';
import { fetchPage, pageImage, pageText, publicUrl, type ImportError } from './page';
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
};

/**
 * The model used when `GEMINI_MODEL` is not set. Small and cheap; reading a recipe off a page does not need more.
 * Google closes older models to new keys before it shuts them down (2.5 Flash-Lite answered 404 for a new key), so
 * when the import starts failing with a 404, the error names the model to move to; set it here or in `GEMINI_MODEL`.
 */
export const defaultModel = 'gemini-3.5-flash-lite';

/** The most of a page the browser extension may send: its recipe data, sharing tags and text, not the whole page. */
export const maxSentPageLength = 200_000;

/**
 * `sentPage` is the page as the person's browser showed it (the browser extension's hand-off: its recipe data, title,
 * sharing tags and main text, as HTML). It is read like a fetched page, so a recipe behind a login or a paywall comes
 * through, and the address is only the recipe's source.
 */
export async function importRecipe(address: string, env: Env, sentPage?: string): Promise<ImportResult> {
  const knownTags = env.knownTags ?? [];
  const url = publicUrl(address);
  if (!url) return { error: 'invalid_url' };

  const platform = socialPlatform(url);
  if (platform) {
    // A post the browser showed: its text holds the caption, which the platform may hide from our server
    const post = sentPage ? { caption: pageText(sentPage), imageUrl: pageImage(sentPage, url.toString()) } : await readPost(platform, url);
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
  if (sentPage) {
    page = { html: sentPage, finalUrl: url.toString() };
  } else {
    try {
      page = await fetchPage(url);
    } catch (error) {
      return { error: typeof error === 'string' ? (error as ImportError) : 'unreachable' };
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

/** The collection's tags the app sends along, checked: at most 60 short strings. */
export function tagList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((tag): tag is string => typeof tag === 'string' && tag.length <= 40).slice(0, 60) : [];
}
