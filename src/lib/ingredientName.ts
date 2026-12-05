// Pure, so the tests can load it without the app's other code.

/**
 * An ingredient's name without its preparation, for a line that only has to say what to take: "(1-inch) piece fresh
 * ginger, peeled and chopped" becomes "piece fresh ginger". Anything in brackets and everything after the first comma
 * goes; a name that would be left empty stays as it is.
 */
export function shortIngredientName(name: string): string {
  const short = name.replace(/\([^)]*\)/g, ' ').split(',')[0].replace(/\s+/g, ' ').trim();
  return short || name.trim();
}
