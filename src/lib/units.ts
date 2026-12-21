import type { Language } from '@/i18n';

/**
 * The units the app knows. A recipe stores the key (`ingredient.unit`) so a unit means the same thing in every
 * language; it is shown in the active language. Anything not in this table is kept and shown as typed.
 */
type UnitDefinition = {
  key: string;
  label: Record<Language, string>;
  /** The label for amounts above one, where it differs ("clove" and "cloves"). Abbreviations and "Stück" don't. */
  plural?: Partial<Record<Language, string>>;
  /** Lower case, without a trailing dot. The label of each language is always recognized too. */
  aliases: string[];
  /** Offered as a suggestion while typing. The rest only shows in the quantity editor. */
  common?: boolean;
};

const units: UnitDefinition[] = [
  { key: 'g', label: { de: 'g', en: 'g' }, aliases: ['gramm', 'gram', 'grams', 'gr'], common: true },
  { key: 'kg', label: { de: 'kg', en: 'kg' }, aliases: ['kilo', 'kilogramm', 'kilogram'], common: true },
  { key: 'ml', label: { de: 'ml', en: 'ml' }, aliases: ['milliliter', 'millilitre', 'milliliters'], common: true },
  { key: 'l', label: { de: 'l', en: 'l' }, aliases: ['liter', 'litre', 'liters', 'litres'], common: true },
  {
    key: 'tbsp',
    label: { de: 'EL', en: 'tbsp' },
    aliases: ['el', 'esslöffel', 'essl', 'tbs', 'tablespoon', 'tablespoons'],
    common: true,
  },
  {
    key: 'tsp',
    label: { de: 'TL', en: 'tsp' },
    aliases: ['tl', 'teelöffel', 'teel', 'teaspoon', 'teaspoons'],
    common: true,
  },
  { key: 'pinch', label: { de: 'Prise', en: 'pinch' }, plural: { de: 'Prisen', en: 'pinches' }, aliases: ['prise', 'prisen', 'pinches'], common: true },
  {
    key: 'piece',
    label: { de: 'Stück', en: 'piece' }, plural: { en: 'pieces' },
    aliases: ['stück', 'stk', 'st', 'pc', 'pcs', 'pieces'],
    common: true,
  },
  { key: 'bunch', label: { de: 'Bund', en: 'bunch' }, plural: { en: 'bunches' }, aliases: ['bund', 'bünde', 'bunches'], common: true },
  { key: 'can', label: { de: 'Dose', en: 'can' }, plural: { de: 'Dosen', en: 'cans' }, aliases: ['dose', 'dosen', 'cans', 'tin', 'tins'], common: true },
  { key: 'clove', label: { de: 'Zehe', en: 'clove' }, plural: { de: 'Zehen', en: 'cloves' }, aliases: ['zehe', 'zehen', 'cloves'], common: true },
  { key: 'slice', label: { de: 'Scheibe', en: 'slice' }, plural: { de: 'Scheiben', en: 'slices' }, aliases: ['scheibe', 'scheiben', 'slices'], common: true },
  { key: 'handful', label: { de: 'Handvoll', en: 'handful' }, plural: { en: 'handfuls' }, aliases: ['handvoll', 'handfuls'] },
  {
    key: 'pack',
    label: { de: 'Packung', en: 'pack' }, plural: { de: 'Packungen', en: 'packs' },
    aliases: ['packung', 'packungen', 'päckchen', 'packs', 'package', 'packet'],
  },
  { key: 'cup', label: { de: 'cup', en: 'cup' }, plural: { de: 'cups', en: 'cups' }, aliases: ['cups', 'tasse', 'tassen'] },
  { key: 'oz', label: { de: 'oz', en: 'oz' }, aliases: ['ounce', 'ounces'] },
  { key: 'lb', label: { de: 'lb', en: 'lb' }, aliases: ['lbs', 'pound', 'pounds'] },
];

const lookup = new Map<string, UnitDefinition>();
for (const unit of units) {
  lookup.set(unit.key, unit);
  for (const alias of unit.aliases) lookup.set(alias, unit);
  for (const label of [...Object.values(unit.label), ...Object.values(unit.plural ?? {})]) lookup.set(label.toLowerCase(), unit);
}

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\.$/, '');
}

/** The key of a known unit for any spelling ("EL", "Esslöffel", "tbsp"), or null. */
export function findUnitKey(text: string): string | null {
  return lookup.get(normalize(text))?.key ?? null;
}

/** What to store for a typed unit: the key if the unit is known, otherwise the text as typed. */
export function normalizeUnit(text: string): string {
  return findUnitKey(text) ?? text.trim();
}

/**
 * The unit as shown in the given language, in the plural for an amount above one ("3 cloves", "2 Dosen"). One or
 * less, or no amount, stays singular. Unknown units come back as stored.
 */
export function unitLabel(unit: string, language: Language, amount: number | null = null): string {
  const key = findUnitKey(unit);
  if (!key) return unit;
  const definition = lookup.get(key)!;
  return (amount !== null && amount > 1 ? definition.plural?.[language] : undefined) ?? definition.label[language];
}

/**
 * The language a recipe's units are written in where it shows as written (its form): the recipe's own, so a line isn't
 * half translated ("1 can chopped tomatoes", never "1 Dose chopped tomatoes"). The app's while the recipe's isn't known,
 * or isn't one the units have a name in.
 */
export function unitLanguageOf(recipeLanguage: string | null | undefined, appLanguage: Language): Language {
  return recipeLanguage === 'de' || recipeLanguage === 'en' ? recipeLanguage : appLanguage;
}

export type UnitOption = { key: string; label: string };

/**
 * Units to suggest while typing. With a prefix, the ones whose label starts with it; from two letters on, also the
 * other spellings ("tabl" finds tbsp). A single letter would otherwise match unrelated words ("t" finds tin).
 */
export function suggestUnits(language: Language, prefix = ''): UnitOption[] {
  const start = normalize(prefix);
  return units
    .filter((unit) => {
      if (!start) return unit.common;
      const names = [unit.key, ...Object.values(unit.label), ...(start.length > 1 ? unit.aliases : [])];
      return names.some((name) => name.toLowerCase().startsWith(start));
    })
    .map((unit) => ({ key: unit.key, label: unit.label[language] }));
}

/** Every known unit, for the quantity editor. */
export function allUnits(language: Language): UnitOption[] {
  return units.map((unit) => ({ key: unit.key, label: unit.label[language] }));
}
