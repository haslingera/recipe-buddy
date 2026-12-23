// Made-up food preferences for the screen atlas and the dev panel's `diet` knobs: shown, never kept.
import { noPreferences, type FoodPreferences } from '@/lib/diet/diet';

/** The preferences a `diet` knob is switched to, or undefined while it is real. */
export function sampledPreferences(value: string | undefined, language: 'de' | 'en'): FoodPreferences | undefined {
  if (value === undefined) return undefined;
  if (value === 'none') return noPreferences;
  return value === 'chosen' ? samples[language] : undefined;
}

const samples: Record<'de' | 'en', FoodPreferences> = {
  de: { diet: 'vegan', without: ['nuts'], dislikes: ['Sellerie', 'Pilze', 'Koriander'] },
  en: { diet: 'vegan', without: ['nuts'], dislikes: ['celeriac', 'mushrooms', 'coriander'] },
};
