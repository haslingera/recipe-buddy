import type { Language } from '@/i18n';

import { formatAmount } from './format';
import { findUnitKey, unitLabel } from './units';

export type IngredientParts = { amount: number | null; unit: string; name: string };

const vulgarFractions: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

// "1 1/2", "1/2", "1,5", "1.5", "1½", "½", "2". The longer forms come first.
const leadingAmount = /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+[.,]\d+|\d+\s*[½¼¾⅓⅔⅛]|\d+|[½¼¾⅓⅔⅛])/;

function toNumber(text: string): number {
  const mixed = text.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = text.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const vulgar = text.match(/^(\d*)\s*([½¼¾⅓⅔⅛])$/);
  if (vulgar) return Number(vulgar[1] || 0) + vulgarFractions[vulgar[2]];
  return Number(text.replace(',', '.'));
}

/**
 * Splits one typed line such as "2 tbsp olive oil" or "400g Tomaten" into amount, unit and name.
 * The unit is only taken from our table of known units (plus `ownUnits`, the units the user typed themselves in
 * this recipe), and only after an amount. Anything else stays in the name ("Salz nach Geschmack"), so nothing the
 * user typed is lost.
 */
export function parseIngredientLine(line: string, ownUnits: string[] = []): IngredientParts {
  const text = line.trim();
  const amountMatch = text.match(leadingAmount);
  if (!amountMatch) return { amount: null, unit: '', name: text };

  const amount = toNumber(amountMatch[0]);
  let rest = text.slice(amountMatch[0].length).trim();

  let unit = '';
  const word = rest.match(/^[\p{L}]+\.?/u);
  if (word) {
    const spelled = word[0].toLowerCase().replace(/\.$/, '');
    const found = findUnitKey(word[0]) ?? ownUnits.find((own) => own.toLowerCase() === spelled);
    if (found) {
      unit = found;
      rest = rest.slice(word[0].length).trim();
    }
  }
  // "2 cups of flour", "400 g von den Tomaten" read better as just the name
  if (unit) rest = rest.replace(/^(of|von)\s+/i, '');

  return { amount, unit, name: rest };
}

/**
 * While the user is still typing the unit ("2 t"): the amount they typed and the part of the unit so far.
 * Null once there is anything after that (a name), so suggestions only show while a unit is being typed.
 */
export function unitBeingTyped(line: string): { amountText: string; prefix: string } | null {
  const text = line.trimStart();
  const amountMatch = text.match(leadingAmount);
  if (!amountMatch) return null;
  const rest = text.slice(amountMatch[0].length);
  const partial = rest.match(/^\s*([\p{L}.]*)$/u);
  return partial ? { amountText: amountMatch[0], prefix: partial[1] } : null;
}

/** The typed form of an ingredient again, for editing a row: "2 EL Olivenöl". */
export function formatIngredientLine({ amount, unit, name }: IngredientParts, language: Language): string {
  return [formatAmount(amount, language), unitLabel(unit, language, amount), name].filter(Boolean).join(' ');
}

/** "400 g", "2 EL" or "4": the quantity part of an ingredient, empty if there is none. */
export function formatQuantity({ amount, unit }: Pick<IngredientParts, 'amount' | 'unit'>, language: Language): string {
  return [formatAmount(amount, language), unitLabel(unit, language, amount)].filter(Boolean).join(' ');
}
