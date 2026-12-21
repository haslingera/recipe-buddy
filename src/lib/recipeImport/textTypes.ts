// What the app and the server share about reading a recipe from a pasted text, without the server's code.

export type TextImportError = 'invalid_text' | 'no_recipe_in_text' | 'unavailable' | 'limit';

/** More than any one recipe: what is longer is a whole page or a book chapter, not a recipe's text. */
export const maxTextLength = 30_000;
