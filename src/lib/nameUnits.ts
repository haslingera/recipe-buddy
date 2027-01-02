// Sizes written inside an ingredient's name ("1 14-ounce can", "(1-inch) piece", "2 pounds") in the unit system
// chosen in Settings. The amount and unit of the ingredient are converted elsewhere (unitConversion.ts); this is for
// what the name itself says. Pure, so it is tested with `npm test`. English unit words only.
import type { UnitSystem } from './unitConversion';

const gramsPerOunce = 28.349523125;
const gramsPerPound = 453.59237;
const cmPerInch = 2.54;
const mlPerFluidOunce = 29.5735295625;

// A number or a range ("14", "1.5", "1/2", "1 1/2", "1½", "1-2", "1–2") then, with a hyphen or space or nothing between, the unit word
const num = String.raw`\d+\s+\d+\/\d+|\d+\s?[½¼¾⅓⅔⅛]|[½¼¾⅓⅔⅛]|\d+(?:[.,]\d+)?(?:\/\d+)?`;
const glyphs: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };
const quantity = String.raw`(${num})(?:\s*[-–]\s*(${num}))?`;

type Rule = { pattern: RegExp; toBase: (n: number) => number; out: (base: number) => { value: number; unit: string } };

const round5 = (n: number) => (n >= 500 ? Math.round(n / 50) * 50 : n >= 100 ? Math.round(n / 10) * 10 : n >= 50 ? Math.round(n / 5) * 5 : Math.round(n));
const grams = (g: number) => (g >= 1000 ? { value: Math.round((g / 1000) * 10) / 10, unit: 'kg' } : { value: round5(g), unit: 'g' });
const centimetres = (cm: number) => ({ value: cm >= 10 ? Math.round(cm) : Math.round(cm * 2) / 2, unit: 'cm' });
const millilitres = (ml: number) => ({ value: round5(ml), unit: 'ml' });

// Longer words first, so "fluid ounce" isn't read as "ounce"
const toMetric: Rule[] = [
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:fl\.?\s?oz\.?|fluid\s+ounces?)(?![\p{L}])`, 'giu'), toBase: (n) => n * mlPerFluidOunce, out: millilitres },
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:ounces?|oz\.?)(?![\p{L}])`, 'giu'), toBase: (n) => n * gramsPerOunce, out: grams },
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:pounds?|lbs?\.?)(?![\p{L}])`, 'giu'), toBase: (n) => n * gramsPerPound, out: grams },
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:inch(?:es)?|in\.|["”″])`, 'giu'), toBase: (n) => n * cmPerInch, out: centimetres },
];
const toUs: Rule[] = [
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:kilograms?|kg)(?![\p{L}])`, 'giu'), toBase: (n) => n * 1000, out: (g) => ounces(g) },
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:grams?|g)(?![\p{L}])`, 'giu'), toBase: (n) => n, out: (g) => ounces(g) },
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:millilitres?|milliliters?|ml)(?![\p{L}])`, 'giu'), toBase: (n) => n, out: (ml) => ({ value: Math.round((ml / mlPerFluidOunce) * 2) / 2, unit: 'fl oz' }) },
  { pattern: new RegExp(String.raw`(?:\b|(?=[½¼¾⅓⅔⅛]))${quantity}([-\s]?)(?:centimetres?|centimeters?|cm)(?![\p{L}])`, 'giu'), toBase: (n) => n, out: (cm) => ({ value: Math.max(0.5, Math.round((cm / cmPerInch) * 2) / 2), unit: 'inch' }) },
];

function ounces(g: number) {
  return g >= gramsPerPound ? { value: Math.round((g / gramsPerPound) * 4) / 4, unit: 'lb' } : { value: Math.max(1, Math.round(g / gramsPerOunce)), unit: 'oz' };
}

function parse(text: string): number {
  const glyph = text.match(/^(\d*)\s?([½¼¾⅓⅔⅛])$/);
  if (glyph) return Number(glyph[1] || 0) + glyphs[glyph[2]];
  const fraction = text.match(/^(?:(\d+)\s+)?(\d+)\/(\d+)$/);
  return fraction ? Number(fraction[1] ?? 0) + Number(fraction[2]) / Number(fraction[3]) : Number(text.replace(',', '.'));
}

/**
 * The name with the sizes in it written in the other system: "1 14-ounce can" becomes "1 400-g can" in metric,
 * "(1-inch) piece" "(2.5-cm) piece", "2 pounds" "900 g". A hyphen between number and unit stays a hyphen. Nothing in the
 * name changes when the view is "as written", or for what is already in the system's units. `locale` writes the decimals.
 */
export function convertNameUnits(name: string, system: UnitSystem, locale = 'en'): string {
  if (system === 'written') return name;
  const rules = system === 'metric' ? toMetric : toUs;
  let result = name;
  for (const rule of rules) {
    result = result.replace(rule.pattern, (match, low: string, high: string | undefined, join: string) => {
      const first = rule.out(rule.toBase(parse(low)));
      const second = high === undefined ? null : rule.out(rule.toBase(parse(high)));
      const write = (value: number) => value.toLocaleString(locale, { maximumFractionDigits: 2, useGrouping: false });
      const unit = (second ?? first).unit;
      const amount = second && second.unit === first.unit ? `${write(first.value)}–${write(second.value)}` : write(first.value);
      return `${amount}${join === '-' ? '-' : ' '}${unit}`;
    });
  }
  return result;
}
