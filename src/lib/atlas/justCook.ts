// Made-up choices in Just cook for the screen atlas and the dev panel's knob: shown, never kept.
import { noPreferences, type FoodPreferences } from '@/lib/diet/diet';
import { thingKey, type Thing } from '@/lib/justCook/dish';
import type { Idea } from '@/lib/justCook/ideas';
import { freshSession, type Session } from '@/lib/justCook/session';
import type { IdeasState } from '@/lib/justCook/useIdeas';

export type JustCookSample = { session: Session; bought: Thing[]; preferences: FoodPreferences; /** Jars that aren't in the cupboard. */ missing: string[]; ideas?: (language: 'de' | 'en') => IdeasState };

const things = (...ids: string[]): Thing[] => ids.map((id) => ({ id }));
const bought = things('tomato', 'celeriac', 'egg', 'feta', 'carrot', 'spinach', 'rice', 'lemon', 'yoghurt', 'potato', 'broccoli', 'butter');
const chosen = things('tomato', 'celeriac');
const kohlrabi: Thing = { name: 'Kohlrabi' };
const preferences: FoodPreferences = { ...noPreferences, diet: 'vegetarian', without: ['nuts'] };
const sample = (session: Partial<Session>, rest: Partial<JustCookSample> = {}): JustCookSample => ({ session: { ...freshSession, home: (session.things ?? []).map(thingKey), ...session }, bought, preferences, missing: [], ...rest });

const full: Partial<Session> = { step: 'dish', things: [...chosen, ...things('carrot', 'whiteBeans', 'lentils', 'potato', 'bread', 'feta', 'oliveOil', 'lemon'), kohlrabi] };

const ideas: Record<'de' | 'en', Idea[]> = {
  en: [
    { title: 'Smoky celeriac and tomato pan with eggs and feta', minutes: 35, note: 'Quick, in one wide pan.', kind: 'pan' },
    { title: 'Smoky roasted tomatoes and celeriac with feta', minutes: 45, note: 'All on one tray, crisp at the edges.', kind: 'tomato' },
    { title: 'Smoky tomato and celeriac soup with feta', minutes: 35, note: 'Something warm for a spoon.', kind: 'soup' },
    { title: 'Warm celeriac salad with eggs and breadcrumbs', minutes: 30, note: 'Half warm, good the next day too.', kind: 'salad' },
    { title: 'Tomato and celeriac bake with feta', minutes: 75, note: 'Bubbling in the middle, brown on top.', kind: 'pie' },
    { title: 'Smoky tomato stew with toasted bread', minutes: 40, note: 'One pot, little to wash up.', kind: 'pot' },
  ],
  de: [
    { title: 'Rauchige Sellerie-Tomaten-Pfanne mit Eiern und Feta', minutes: 35, note: 'Schnell, in einer großen Pfanne.', kind: 'pan' },
    { title: 'Rauchige Ofentomaten mit Sellerie und Feta', minutes: 45, note: 'Alles auf einem Blech, knusprig am Rand.', kind: 'tomato' },
    { title: 'Rauchige Tomaten-Sellerie-Suppe mit Feta', minutes: 35, note: 'Etwas Warmes zum Löffeln.', kind: 'soup' },
    { title: 'Lauwarmer Selleriesalat mit Eiern und Bröseln', minutes: 30, note: 'Halb warm, auch am nächsten Tag gut.', kind: 'salad' },
    { title: 'Tomaten-Sellerie-Auflauf mit Feta', minutes: 75, note: 'In der Mitte blubbert es, oben ist er braun.', kind: 'pie' },
    { title: 'Rauchiger Tomateneintopf mit geröstetem Brot', minutes: 40, note: 'Ein Topf, wenig Abwasch.', kind: 'pot' },
  ],
};
const ideasSample = (count: number, state: Partial<IdeasState> = {}) =>
  sample({ step: 'ideas', things: chosen }, { ideas: (language) => ({ list: ideas[language].slice(0, count), asking: false, problem: null, more: true, ...state }) });

const samples: Record<string, JustCookSample> = {
  first: sample({}, { bought: [], preferences: noPreferences }),
  // Something of one's own, too, that the table doesn't know
  chosen: sample({ things: [...chosen, kohlrabi] }),
  typing: sample({ things: [{ id: 'tomato' }, kohlrabi, { name: 'Leftover roast vegetables from Sunday with rosemary' }] }),
  dish: sample({ step: 'dish', things: chosen }),
  full: sample(full),
  closed: sample(full),
  flavour: sample({ step: 'flavour', things: chosen }),
  ideas: ideasSample(3),
  ideasLoading: ideasSample(0, { asking: true }),
  ideasMore: ideasSample(3, { asking: true }),
  ideasAll: ideasSample(6, { more: false }),
  ideasFailed: ideasSample(0, { problem: 'failed' }),
  ideasLimit: ideasSample(3, { problem: 'limit' }),
  // More of them failed; the limit was reached before the first
  ideasMoreFailed: ideasSample(3, { problem: 'failed' }),
  ideasLimitFirst: ideasSample(0, { problem: 'limit', more: false }),
  missing: sample({ step: 'flavour', things: chosen, flavour: 'plain' }, { missing: ['cumin', 'turmeric', 'salt', 'blackPepper', 'cookingOil'] }),
};

export const justCookSample = (value: string | undefined): JustCookSample | null => (value ? (samples[value] ?? null) : null);
