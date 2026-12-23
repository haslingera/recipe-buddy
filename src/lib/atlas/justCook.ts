// Made-up choices in Just cook for the screen atlas and the dev panel's knob: shown, never kept.
import { noPreferences, type FoodPreferences } from '@/lib/diet/diet';
import type { Thing } from '@/lib/justCook/dish';
import { freshSession, type Session } from '@/lib/justCook/session';

export type JustCookSample = { session: Session; bought: Thing[]; preferences: FoodPreferences };

const things = (...ids: string[]): Thing[] => ids.map((id) => ({ id }));
const bought = things('tomato', 'celeriac', 'egg', 'feta', 'carrot', 'spinach', 'rice', 'lemon', 'yoghurt', 'potato');
const chosen = things('tomato', 'celeriac');
const preferences: FoodPreferences = { ...noPreferences, diet: 'vegetarian', without: ['nuts'] };

const samples: Record<string, JustCookSample> = {
  first: { session: freshSession, bought: [], preferences: noPreferences },
  chosen: { session: { ...freshSession, things: chosen }, bought, preferences },
  // Something of one's own, too, that the table doesn't know
  typing: { session: { ...freshSession, things: [{ id: 'tomato' }, { name: 'Kohlrabi' }, { name: 'Leftover roast vegetables from Sunday with rosemary' }] }, bought, preferences },
  dish: { session: { ...freshSession, step: 'dish', things: chosen }, bought, preferences },
  full: { session: { ...freshSession, step: 'dish', things: [...chosen, ...things('egg', 'bread', 'feta', 'sunflowerSeeds'), { name: 'Kohlrabi' }] }, bought, preferences },
  flavour: { session: { ...freshSession, step: 'flavour', things: chosen }, bought, preferences },
};

export const justCookSample = (value: string | undefined): JustCookSample | null => (value ? (samples[value] ?? null) : null);
