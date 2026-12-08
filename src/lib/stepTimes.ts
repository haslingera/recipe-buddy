// The times a step's text gives ("8–10 minutes", "1 Std.", "1 hour 30 minutes", "eine halbe Stunde"), so cooking
// mode can start a timer from them. Both app languages; a range starts at its lower end. Pure, so it is tested with
// `npm test`.

export type StepTime = {
  /** Where it is in the text: `text.slice(start, end)` is the time as written. */
  start: number;
  end: number;
  /** How long, in seconds: the lower end of a range. */
  seconds: number;
  /** The upper end of a range; the same as `seconds` for one time. */
  maxSeconds: number;
};

const unitSeconds: [RegExp, number][] = [
  [/^(?:s|sek\.?|sekunden?|sec\.?|secs?|seconds?)$/i, 1],
  [/^(?:min\.?|mins?|minuten?|minutes?|minute)$/i, 60],
  [/^(?:h|hrs?|hours?|std\.?|stunden?)$/i, 3600],
];

// Words for one, and for a half, before a unit ("an hour", "eine Stunde", "half an hour", "eine halbe Stunde")
const words: Record<string, number> = {
  a: 1, an: 1, one: 1, ein: 1, eine: 1, einer: 1, einen: 1,
  two: 2, zwei: 2, three: 3, drei: 3, four: 4, vier: 4, five: 5, 'fünf': 5, ten: 10, zehn: 10,
};
const fractions: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75 };

const number = String.raw`\d+(?:[.,]\d+)?\s?[½¼¾]?|[½¼¾]`;
const word = String.raw`a|an|one|two|three|four|five|ten|ein|eine|einer|einen|zwei|drei|vier|fünf|zehn`;
const half = String.raw`half\s+an?|(?:eine|einer)\s+halben?`;
const unit = String.raw`sekunden?|sek\.?|seconds?|secs?|sec\.?|minuten?|minutes?|mins?|min\.?|stunden?|std\.?|hours?|hrs?|h|s`;
// Only plain features (no lookbehind, no named groups), which every JavaScript engine the app runs on has: whether a time
// starts a word is checked by hand. Groups: 1 half, 2 from, 3 to, 4 unit
const source = String.raw`(?:(${half})|(${number}|${word})(?:\s*(?:–|-|—|to|bis|or|oder)\s*(${number}))?)[\s-]*(${unit})(?![\p{L}])`;
const pattern = (() => {
  try {
    return new RegExp(source, 'giu');
  } catch {
    // An engine without these escapes finds no times; cooking mode works the same without the links
    return null;
  }
})();
const wordChar = /[\p{L}\d]/u;

function amount(value: string): number | null {
  const text = value.trim().toLowerCase();
  if (text in words) return words[text];
  const match = /^(\d+(?:[.,]\d+)?)?\s?([½¼¾])?$/.exec(text);
  if (!match || (!match[1] && !match[2])) return null;
  return (match[1] ? Number(match[1].replace(',', '.')) : 0) + (match[2] ? fractions[match[2]] : 0);
}

function secondsOf(unitText: string): number | null {
  // "Min." with its dot, or "min" at the end of a sentence: the dot is not part of the unit there either way
  const clean = unitText.toLowerCase();
  for (const [test, seconds] of unitSeconds) if (test.test(clean)) return seconds;
  return null;
}

/** The longest a timer may be: anything beyond a day is not a cooking time. */
const longest = 24 * 3600;

/** Every time the text gives, in order. Times that follow each other ("1 hour 30 minutes") are one. */
export function stepTimes(text: string): StepTime[] {
  const found: (StepTime & { unit: number })[] = [];
  if (!pattern) return [];
  pattern.lastIndex = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    // Only where a word starts: "a10 minutes" is no time, but a later part of it may be
    if (match.index > 0 && wordChar.test(text[match.index - 1])) {
      pattern.lastIndex = match.index + 1;
      continue;
    }
    const groups = { half: match[1], from: match[2], to: match[3], unit: match[4] };
    const per = secondsOf(groups.unit);
    if (!per) continue;
    let low: number | null;
    let high: number | null;
    if (groups.half) {
      low = high = 0.5;
    } else {
      low = amount(groups.from);
      high = groups.to ? amount(groups.to) : low;
    }
    if (low === null || high === null || low <= 0 || high < low) continue;
    // A lone "s" or "h" needs a number before it, so "a s" or "eine h" in a sentence is no time
    if (/^[sh]$/i.test(groups.unit) && !/\d/.test(groups.from ?? '')) continue;
    const seconds = Math.round(low * per);
    const maxSeconds = Math.round(high * per);
    if (maxSeconds > longest) continue;
    found.push({ start: match.index, end: match.index + match[0].length, seconds, maxSeconds, unit: per });
  }
  // "1 hour 30 minutes", "1 Stunde und 30 Minuten", "1 h 30 min": a larger unit and then a smaller one, side by side
  const joined: StepTime[] = [];
  let previous: (StepTime & { unit: number }) | null = null;
  for (const time of found) {
    const between = previous ? text.slice(previous.end, time.start) : null;
    if (previous && between !== null && /^\s*(?:and|und)?\s*$/i.test(between) && time.unit < previous.unit && previous.seconds === previous.maxSeconds) {
      const last = joined[joined.length - 1];
      joined[joined.length - 1] = { start: last.start, end: time.end, seconds: last.seconds + time.seconds, maxSeconds: last.maxSeconds + time.maxSeconds };
      previous = { ...time, unit: time.unit };
      continue;
    }
    joined.push({ start: time.start, end: time.end, seconds: time.seconds, maxSeconds: time.maxSeconds });
    previous = time;
  }
  return joined;
}

/** The text in parts: plain text, and the times in it, for showing the times as links. */
export function withTimes(text: string): ({ text: string } | { text: string; time: StepTime })[] {
  const parts: ({ text: string } | { text: string; time: StepTime })[] = [];
  let at = 0;
  for (const time of stepTimes(text)) {
    if (time.start > at) parts.push({ text: text.slice(at, time.start) });
    parts.push({ text: text.slice(time.start, time.end), time });
    at = time.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return parts;
}
