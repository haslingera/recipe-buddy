// Made-up choices in Just cook for the screen atlas and the dev panel's knob: shown, never kept.
import { noPreferences, type FoodPreferences } from '@/lib/diet/diet';
import { thingKey, type Thing } from '@/lib/justCook/dish';
import { freshSession, type Session } from '@/lib/justCook/session';

export type JustCookSample = { session: Session; bought: Thing[]; preferences: FoodPreferences; /** Jars that aren't in the cupboard. */ missing: string[] };

const things = (...ids: string[]): Thing[] => ids.map((id) => ({ id }));
const bought = things('tomato', 'celeriac', 'egg', 'feta', 'carrot', 'spinach', 'rice', 'lemon', 'yoghurt', 'potato', 'broccoli', 'butter');
const chosen = things('tomato', 'celeriac');
const kohlrabi: Thing = { name: 'Kohlrabi' };
const preferences: FoodPreferences = { ...noPreferences, diet: 'vegetarian', without: ['nuts'] };
const sample = (session: Partial<Session>, rest: Partial<JustCookSample> = {}): JustCookSample => ({ session: { ...freshSession, home: (session.things ?? []).map(thingKey), ...session }, bought, preferences, missing: [], ...rest });

const full: Partial<Session> = { step: 'dish', things: [...chosen, ...things('carrot', 'whiteBeans', 'lentils', 'potato', 'bread', 'feta', 'oliveOil', 'lemon'), kohlrabi] };

const samples: Record<string, JustCookSample> = {
  first: sample({}, { bought: [], preferences: noPreferences }),
  // Something of one's own, too, that the table doesn't know
  chosen: sample({ things: [...chosen, kohlrabi] }),
  typing: sample({ things: [{ id: 'tomato' }, kohlrabi, { name: 'Leftover roast vegetables from Sunday with rosemary' }] }),
  dish: sample({ step: 'dish', things: chosen }),
  full: sample(full),
  closed: sample(full),
  flavour: sample({ step: 'flavour', things: chosen }),
  missing: sample({ step: 'flavour', things: chosen, flavour: 'plain' }, { missing: ['cumin', 'turmeric', 'salt', 'blackPepper', 'cookingOil'] }),
};

export const justCookSample = (value: string | undefined): JustCookSample | null => (value ? (samples[value] ?? null) : null);
