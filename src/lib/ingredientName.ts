// Pure, so the tests can load it without the app's other code.

/**
 * An ingredient's name without its preparation, for a line that only has to say what to take: "(1-inch) piece fresh
 * ginger, peeled and chopped" becomes "piece fresh ginger". Anything in brackets and everything after the first comma
 * goes (also a bracket left open: "parsley (finely chopped"), but for the size of a can or pack in front ("(28 oz) chopped
 * tomatoes", see `splitPackedSize`), which says which one to take; a name that would be left empty stays as it is.
 */
export function shortIngredientName(name: string): string {
  const size = name.match(/^\(\d+(?:[.,]\d+)? (?:g|kg|ml|l|oz|lb)\) /)?.[0] ?? '';
  const short = name
    .slice(size.length)
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\(.*$/, ' ')
    .split(',')[0]
    .replace(/\s+/g, ' ')
    .trim();
  return short ? size + short : name.trim();
}

/**
 * An ingredient's name as it is shown in a list, after its amount or on its own. Names are written as they would be in a
 * running sentence ("olive oil", "Dijon mustard", German "glatte Petersilie"), so after an amount they read on ("2 tbsp
 * olive oil"); a name that starts the line, without an amount, starts with a capital like any line ("Salt",
 * "Glatte Petersilie").
 */
export function shownIngredientName(name: string, hasQuantity: boolean): string {
  if (hasQuantity || !name) return name;
  return name.charAt(0).toLocaleUpperCase() + name.slice(1);
}
