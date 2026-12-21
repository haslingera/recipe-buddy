// The app's side of reading a recipe from a text pasted into the link field or shared from another app: sends it to the
// server (src/app/import-text+api.ts) and hands the draft to the form.
import { sessionHeaders } from './account';
import { importedRecipe, setPendingImport } from './linkImport';
import type { ImportedDraft } from './recipeImport/jsonLd';
import { maxTextLength, type TextImportError } from './recipeImport/textTypes';

export type TextImportProblem = TextImportError | 'offline' | 'too_long';

/** Reads the recipe in the text and leaves it for the form as a draft. Gives back what went wrong, if anything. */
export async function importFromText(text: string, tags: string[] = []): Promise<TextImportProblem | null> {
  if (text.trim().length > maxTextLength) return 'too_long';
  let response: Response;
  try {
    response = await fetch('/import-text', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(await sessionHeaders()) },
      body: JSON.stringify({ text, tags }),
    });
  } catch {
    return 'offline';
  }
  const answer = await response.text().catch(() => '');
  let body: Partial<{ draft: ImportedDraft; error: TextImportError; reason: string }> = {};
  try {
    body = JSON.parse(answer);
  } catch {
    // Not our answer, e.g. a hosting error page
  }
  if (!body.draft) {
    // For whoever looks into it in the browser's console; the screen shows the message for the error
    console.warn(`Text import failed: ${body.error ?? `the server answered ${response.status}: ${answer.slice(0, 300)}`}${body.reason ? ` (${body.reason})` : ''}`);
    return body.error ?? 'unavailable';
  }
  const { recipe, fills } = importedRecipe(body.draft, null);
  setPendingImport({ recipe, fills, photo: null, text: true });
  return null;
}
