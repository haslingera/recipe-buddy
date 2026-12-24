// Made-up choices in Just cook for the screen atlas and the dev panel's knob: shown, never kept.
import { estimated } from '@/lib/atlas/fixtures';
import { noPreferences, type FoodPreferences } from '@/lib/diet/diet';
import { thingKey, type Thing } from '@/lib/justCook/dish';
import type { Idea, KeptIdea } from '@/lib/justCook/ideas';
import { freshSession, type Session } from '@/lib/justCook/session';
import type { RecipeProblem } from '@/lib/justCook/useIdeaRecipe';
import type { IdeasState } from '@/lib/justCook/useIdeas';
import { recipeFromDraft } from '@/lib/linkImport';
import type { ImportedDraft } from '@/lib/recipeImport/jsonLd';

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
const keptIdeas = (language: 'de' | 'en'): KeptIdea[] => ideas[language].map((idea, index) => ({ ...idea, id: `atlas-${index}`, ...(index === 2 ? { savedId: 'atlas-saved' } : {}) }));

const recipes: Record<'de' | 'en', Pick<ImportedDraft, 'ingredients' | 'steps' | 'tags'>> = {
  en: {
    ingredients: ['½ small celeriac, in 1 cm cubes', '400 g tomatoes, chopped', '4 eggs', '100 g feta', '2 tbsp olive oil', '1 tsp smoked paprika', '½ tsp cumin', '1 pinch chilli flakes', 'salt'],
    steps: [
      'Heat the oil in a wide pan and add the celeriac with a pinch of salt. Leave it alone until the edges are brown, then turn it, about 12 minutes in all.',
      'Stir in the smoked paprika, cumin and chilli flakes and fry for half a minute, until it smells good. Add the tomatoes and simmer for 8 minutes, until it is thick.',
      'Make four hollows, crack an egg into each and put the lid on. After 6 minutes the whites are set and the yolks still soft.',
      'Crumble the feta over it and take the pan to the table.',
    ],
    tags: ['vegetarian'],
  },
  de: {
    ingredients: ['½ kleiner Knollensellerie, in 1 cm großen Würfeln', '400 g Tomaten, gehackt', '4 Eier', '100 g Feta', '2 EL Olivenöl', '1 TL geräuchertes Paprikapulver', '½ TL Kreuzkümmel', '1 Prise Chiliflocken', 'Salz'],
    steps: [
      'Das Öl in einer großen Pfanne erhitzen und den Sellerie mit einer Prise Salz hineingeben. In Ruhe lassen, bis die Ränder braun sind, dann wenden, insgesamt etwa 12 Minuten.',
      'Paprikapulver, Kreuzkümmel und Chiliflocken einrühren und eine halbe Minute braten, bis es duftet. Die Tomaten dazugeben und 8 Minuten köcheln lassen, bis es dick ist.',
      'Vier Mulden formen, in jede ein Ei schlagen und den Deckel auflegen. Nach 6 Minuten ist das Eiweiß fest und das Eigelb noch weich.',
      'Den Feta darüberbröseln und die Pfanne auf den Tisch stellen.',
    ],
    tags: ['vegetarisch'],
  },
};
// By line, for both servings
const nutrition: Parameters<typeof estimated>[1] = [[126, 4.5, 28, 0.9], [72, 3.6, 15.6, 0.8], [286, 25, 1.4, 19], [264, 14, 4, 21], [240, 0, 0, 27], [6, 0.3, 1.2, 0.3], [4, 0.2, 0.4, 0.2], [1, 0, 0.2, 0.1], [0, 0, 0, 0]];
const stepIngredients = [[4, 0, 8], [5, 6, 7, 1], [2], [3]];

/** One of the made-up ideas (`atlas-0` …) on its own page, in the state the knob says. */
export function atlasIdea(id: string, language: 'de' | 'en', state: string | undefined): { idea: KeptIdea | null; problem: RecipeProblem | null } {
  const { savedId: _saved, ...idea } = keptIdeas(language)[Number(id.split('-')[1])] ?? keptIdeas(language)[0];
  if (state === 'gone') return { idea: null, problem: null };
  if (state === 'failed' || state === 'offline' || state === 'limit') return { idea, problem: state };
  if (state === 'writing') return { idea, problem: null };
  const { ingredients, steps, tags } = recipes[language];
  const draft: ImportedDraft = { title: idea.title, description: idea.note, servings: 2, prepTime: 10, cookTime: idea.minutes - 10, ingredients, steps, stepIngredients, tags, imageUrl: null, language };
  const recipe = estimated(recipeFromDraft(draft, null), nutrition, { 4: { de: 'Olivenöl', en: 'olive oil' } });
  return { idea: { ...idea, recipe, ...(state === 'saved' ? { savedId: 'atlas-saved' } : {}) }, problem: null };
}

const ideasSample = (count: number, state: Partial<IdeasState> = {}) =>
  sample({ step: 'ideas', things: chosen }, { ideas: (language) => ({ list: keptIdeas(language).slice(0, count), asking: false, problem: null, more: true, ...state }) });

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
