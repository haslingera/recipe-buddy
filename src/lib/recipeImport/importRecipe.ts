// The whole import on the server: fetch the page, read the recipe from its data, or from its text if it has none.
import { recipeFromJsonLd, type ImportedDraft } from './jsonLd';
import { recipeFromText } from './llm';
import { fetchPage, pageImage, pageText, publicUrl, type ImportError } from './page';
import { readPost, socialPlatform } from './social';

/** `reason` is for whoever looks into a failure (the browser's network tab, the hosting logs), not for the app's texts. */
export type ImportResult = { draft: ImportedDraft; sourceUrl: string } | { error: ImportError; reason?: string };

type Env = {
  GEMINI_API_KEY?: string;
  GEMINI_MODEL?: string;
  /** Asked right before the model is, as only those imports count toward the daily limit. */
  withinLimit?: () => Promise<boolean>;
};

/**
 * The model used when `GEMINI_MODEL` is not set. Small and cheap; reading a recipe off a page does not need more.
 * Google closes older models to new keys before it shuts them down (2.5 Flash-Lite answered 404 for a new key), so
 * when the import starts failing with a 404, the error names the model to move to; set it here or in `GEMINI_MODEL`.
 */
export const defaultModel = 'gemini-3.5-flash-lite';

export async function importRecipe(address: string, env: Env): Promise<ImportResult> {
  const url = publicUrl(address);
  if (!url) return { error: 'invalid_url' };

  const platform = socialPlatform(url);
  if (platform) {
    const post = await readPost(platform, url);
    if (!post) return { error: 'no_caption', reason: `${platform} showed no caption for this post` };
    if (!env.GEMINI_API_KEY) return { error: 'no_recipe_in_post', reason: 'GEMINI_API_KEY is not set' };
    if (env.withinLimit && !(await env.withinLimit())) return { error: 'limit' };
    try {
      const fromCaption = await recipeFromText(post.caption, post.imageUrl, { apiKey: env.GEMINI_API_KEY, model: env.GEMINI_MODEL || defaultModel }, 'post');
      return fromCaption ? { draft: fromCaption, sourceUrl: url.toString() } : { error: 'no_recipe_in_post', reason: 'The model found no recipe in the caption' };
    } catch (error) {
      return { error: 'unavailable', reason: error instanceof Error ? error.message : String(error) };
    }
  }

  let page: { html: string; finalUrl: string };
  try {
    page = await fetchPage(url);
  } catch (error) {
    return { error: typeof error === 'string' ? (error as ImportError) : 'unreachable' };
  }

  // The page's own recipe data comes first: exact, and free
  const fromData = recipeFromJsonLd(page.html, page.finalUrl);
  if (fromData) return { draft: { ...fromData, imageUrl: fromData.imageUrl ?? pageImage(page.html, page.finalUrl) }, sourceUrl: page.finalUrl };

  if (!env.GEMINI_API_KEY) return { error: 'no_recipe', reason: 'No JSON-LD recipe, and GEMINI_API_KEY is not set' };
  if (env.withinLimit && !(await env.withinLimit())) return { error: 'limit' };
  try {
    const fromText = await recipeFromText(pageText(page.html), pageImage(page.html, page.finalUrl), {
      apiKey: env.GEMINI_API_KEY,
      model: env.GEMINI_MODEL || defaultModel,
    });
    return fromText ? { draft: fromText, sourceUrl: page.finalUrl } : { error: 'no_recipe', reason: 'The model found no recipe in the text' };
  } catch (error) {
    return { error: 'unavailable', reason: error instanceof Error ? error.message : String(error) };
  }
}
