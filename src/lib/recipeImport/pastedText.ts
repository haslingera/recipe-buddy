// Reading a recipe from a text the person pasted into the link field or shared from another app. Server only.
import type { ImportedDraft } from './jsonLd';
import { recipeFromText, type Options } from './llm';
import { maxTextLength, type TextImportError } from './textTypes';

export { maxTextLength, type TextImportError };
export type TextImportResult = { draft: ImportedDraft } | { error: TextImportError; reason?: string };

/** The text from a request body, or null if it isn't what the app sends. */
export function textFromBody(body: unknown): string | null {
  const text = (body as { text?: unknown } | null)?.text;
  if (typeof text !== 'string') return null;
  const trimmed = text.trim();
  return trimmed.length > 0 && trimmed.length <= maxTextLength ? trimmed : null;
}

export async function recipeFromPastedText(text: string, options: Options, knownTags: string[] = []): Promise<TextImportResult> {
  let draft: ImportedDraft | null;
  try {
    draft = await recipeFromText(text, null, options, 'pasted', knownTags);
  } catch (error) {
    return { error: 'unavailable', reason: error instanceof Error ? error.message : String(error) };
  }
  if (!draft) return { error: 'no_recipe_in_text', reason: 'The model found no recipe in the text' };
  return { draft };
}
