import { useMemo } from 'react';

import { useLanguage } from '@/i18n';
import type { FoodPreferences } from '@/lib/diet/diet';
import { lineSuggestions, type BoughtBefore } from '@/lib/groceries';
import { foodIn } from '@/lib/groceryDictionary';
import { parseIngredientLine } from '@/lib/ingredient';
import { maySuggest, thingFor, thingKey, thingName } from '@/lib/justCook/dish';

/** The most names offered on a touch screen. */
const offeredNames = 3;

/**
 * What the text typed in step 1 could become. `ghost` is the rest of the first name and `finished` that name, for a real
 * keyboard; `names` are the first few for chips, without what is typed itself (`typed`, as its own chip would say it).
 */
export function useThingNames(text: string, history: BoughtBefore, preferences: FoodPreferences) {
  const { language } = useLanguage();
  const dictionary = useMemo(() => foodIn(language).filter(({ name }) => maySuggest(name, preferences)), [language, preferences]);
  // Only food, as in the chips: the list remembers kitchen roll too
  const food = useMemo(() => history.filter(({ name }) => thingFor(name, language).id && maySuggest(name, preferences)), [history, preferences, language]);
  return useMemo(() => {
    const parts = parseIngredientLine(text);
    const suggestions = lineSuggestions(food, dictionary, { text, amount: parts.amount, name: parts.name }, []);
    // As the chips write it
    const named = (name: string) => thingName({ name }, language);
    // Nor one thing under two names ("lemon" as it was bought, "Lemons" from the dictionary)
    const names = new Map<string, string>();
    for (const { name, source } of suggestions.rows) {
      const key = thingKey(thingFor(name, language));
      if (source !== 'typed' && !names.has(key) && names.size < offeredNames) names.set(key, named(name));
    }
    const written = parts.name.trim();
    return {
      ghost: suggestions.ghost,
      finished: suggestions.tab === null ? null : named(suggestions.rows[suggestions.tab].name),
      typed: written && !names.has(thingKey(thingFor(written, language))) ? named(written) : null,
      names: [...names.values()],
    };
  }, [food, dictionary, text, language]);
}
