// Small text helpers for reading an ingredient line, kept apart from ingredient.ts so the tests can load them.

// "-3", " – 3", "-1/2", "-1,5": the upper end of a range like "2-3", right after the amount
const rangeEnd = /^\s*[-–—]\s*(\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+|[½¼¾⅓⅔⅛])(?![\d/])/;

/**
 * The upper end of a range that follows the amount ("2-3 EL Tomatenmark": "3"), and the line after it. Null when
 * there is no range, so "2 Eier" and "3-Minuten-Ei" stay as they are.
 */
export function splitRangeEnd(rest: string): { end: string; rest: string } | null {
  const match = rest.match(rangeEnd);
  return match ? { end: match[1].replace(/\s+/g, ' '), rest: rest.slice(match[0].length) } : null;
}

/** "Fisolen , TK" becomes "Fisolen, TK": no space before a comma or semicolon, and single spaces. */
export function tidyName(name: string): string {
  return name
    .replace(/\s+([,;])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
