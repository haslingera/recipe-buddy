// Made-up recipes and cookbooks for the screen atlas (/dev/screens): each frame's test profile is filled with them
// once, so every screen can be looked at with nothing, a few or many recipes. They are data, not interface text, so
// they live here in both languages instead of in the translations.
import * as Crypto from 'expo-crypto';

import type { RecipeRepository } from '@/db/repository';
import type { Language } from '@/i18n';
import { recipeGroceries } from '@/lib/groceries';
import { parseIngredientLine } from '@/lib/ingredient';
import type { QueuedLink } from '@/lib/linkQueue';
import type { ImportedDraft } from '@/lib/recipeImport/jsonLd';
import { samplePhoto } from '@/lib/samplePhoto';
import { sampleRecipe } from '@/lib/sampleRecipe';
import { remember } from '@/lib/useGroceries';
import type { SentRecipe } from '@/lib/sendRecipe';
import { dietStamp } from '@/lib/diet/diet';
import { lineStamp, pageStamp } from '@/lib/nutrition/nutrition';
import type { IngredientDiet, NutritionValues, RecipeInput } from '@/types/recipe';

// `few` is `some` with a short grocery list (five rows), for a list that rests on the docked line
export type AtlasData = 'none' | 'few' | 'some' | 'many';

/** The recipes and cookbooks a screen of the atlas can be opened with, by name. */
export type FixtureIds = { recipes: Record<string, string>; cookbooks: Record<string, string> };

const storageKey = 'atlas.fixtures';

type Draft = { lines: string[]; steps: string[] };

function input(base: Partial<RecipeInput> & { title: string }, draft: Draft = { lines: [], steps: [] }): RecipeInput {
  let group: string | undefined;
  const ingredients = [];
  for (const line of draft.lines) {
    // "# For the dough" starts a group, as in an imported file
    if (line.startsWith('# ')) {
      group = line.slice(2);
      continue;
    }
    ingredients.push({ id: Crypto.randomUUID(), ...parseIngredientLine(line), ...(group ? { group } : {}) });
  }
  return {
    language: null,
    translations: {},
    nutrition: null,
    description: null,
    servings: null,
    prepTime: null,
    cookTime: null,
    imagePath: null,
    sourceNote: null,
    sourceUrl: null,
    tags: [],
    notes: null,
    rating: null,
    ...base,
    ingredients,
    steps: draft.steps.map((text) => ({ text })),
  };
}

type Line = [kcal: number, protein: number, carbs: number, fat: number] | null;

/**
 * An estimate as the model and the food table would give it, line by line in the recipe's order, so the recipe page
 * shows its sentence without asking. `names` are what "most of it comes from" says, by line.
 */
export function estimated(recipe: RecipeInput, lines: Line[], names: Record<number, { de: string; en: string }> = {}): RecipeInput {
  const ingredients: NonNullable<RecipeInput['nutrition']>['ingredients'] = {};
  recipe.ingredients.forEach((ingredient, index) => {
    const line = lines[index];
    const values: NutritionValues | null = line ? { kcal: line[0], protein: line[1], carbs: line[2], fat: line[3] } : null;
    ingredients[ingredient.id] = { stamp: lineStamp(ingredient), values, ...(names[index] ? { name: names[index] } : {}) };
  });
  return { ...recipe, nutrition: { ingredients } };
}

/** What some lines contain and could be swapped for, as the model would say, by line; the others contain nothing. */
function withContents(recipe: RecipeInput, lines: Record<number, Omit<IngredientDiet, 'stamp'>>): RecipeInput {
  const diet = recipe.ingredients.map((each, index) => [each.id, { ...(lines[index] ?? { contains: [] }), stamp: dietStamp(each) }]);
  return { ...recipe, nutrition: { ingredients: {}, ...recipe.nutrition, diet: Object.fromEntries(diet) } };
}

const margarine = { en: 'margarine', de: 'Margarine', contains: [] };
const cakeContents: Record<number, Omit<IngredientDiet, 'stamp'>> = {
  0: { contains: ['gluten'], instead: [{ en: 'gluten-free flour mix', de: 'glutenfreie Mehlmischung', contains: [] }] },
  1: { contains: ['dairy'], instead: [margarine] },
  3: { contains: ['eggs'], instead: [{ en: 'apple sauce', de: 'Apfelmus', contains: [] }] },
  6: { contains: ['dairy'], instead: [{ en: 'almond milk', de: 'Mandelmilch', contains: ['nuts'] }, { en: 'oat milk', de: 'Hafermilch', contains: ['gluten'] }] },
  12: { contains: ['dairy'], instead: [margarine] },
  13: { contains: ['dairy'] },
  14: { contains: [], maybe: ['animal'] },
  15: { contains: ['dairy'], instead: [{ en: 'oat cream', de: 'Hafersahne', contains: ['gluten'] }] },
  17: { contains: ['nuts'], fine: true },
};

/** The figures a recipe's page gave, per serving. */
function fromPage(recipe: RecipeInput, perServing: NutritionValues): RecipeInput {
  return { ...recipe, nutrition: { page: { stamp: pageStamp(recipe), perServing }, ingredients: {} } };
}

/** Everything filled in: photo, notes, rating, tags, steps linked to their ingredients. */
function full(language: Language, imagePath: string): RecipeInput {
  const recipe = withContents(estimated(
    sampleRecipe(language, 'curry'),
    [[239, 0, 0, 27], [60, 2, 14, 0], [9, 0, 2, 0], [13, 1, 2, 1], [552, 37, 100, 2], [788, 8, 11, 85], [68, 6, 13, 1], [44, 1, 10, 0], null],
    { 4: { de: 'den Riesenbohnen', en: 'the butter beans' }, 5: { de: 'der Kokosmilch', en: 'the coconut milk' } },
  ), { 8: { contains: ['dairy'], instead: [{ en: 'soy yoghurt', de: 'Sojajoghurt', contains: ['soy'] }] } });
  return {
    ...recipe,
    imagePath,
    tags: language === 'de' ? ['vegetarisch', 'unter der woche'] : ['vegetarian', 'weeknight'],
    notes:
      language === 'de'
        ? 'Mit doppelter Menge Brokkoli noch besser. Die Bohnen dürfen ruhig zerfallen.\nBeim nächsten Mal mit Limette.'
        : 'Even better with twice the broccoli. Let the beans fall apart a little.\nNext time: a squeeze of lime.',
    rating: 4,
  };
}

/** The longest a recipe gets: a long title, groups, many ingredients and steps, a web address as its source. */
function long(language: Language): RecipeInput {
  const de = language === 'de';
  // Partly counted: the vanilla pod has no weight the model could give
  return withContents(estimated(input(
    {
      title: de
        ? 'Omas sonntäglicher Apfel-Zimt-Schichtkuchen mit Nussbutterglasur und gerösteten Haselnüssen'
        : 'Grandma’s Sunday apple and cinnamon layer cake with brown butter glaze and toasted hazelnuts',
      description: de
        ? 'Ein Kuchen für einen langen Nachmittag: drei Böden, eine Füllung aus geschmorten Äpfeln und eine Glasur, die nach Karamell schmeckt. Er hält sich drei Tage und wird jeden Tag besser.'
        : 'A cake for a long afternoon: three layers, a filling of braised apples and a glaze that tastes of caramel. It keeps for three days and gets better every day.',
      servings: 12,
      prepTime: 75,
      cookTime: 50,
      sourceUrl: 'https://www.example.com/rezepte/apfel-zimt-schichtkuchen-mit-nussbutterglasur',
      sourceNote: 'www.example.com',
      tags: de ? ['backen', 'kuchen', 'wochenende', 'für gäste'] : ['baking', 'cake', 'weekend', 'for guests'],
    },
    {
      lines: de
        ? ['# Für den Teig', '400 g Mehl', '250 g Butter, weich', '200 g Zucker', '4 Eier', '1 Pck Backpulver', '1 Prise Salz', '200 ml Milch', '1 TL Zimt', '# Für die Füllung', '6 Äpfel, säuerlich', '2 EL Zitronensaft', '60 g brauner Zucker', '1 Vanilleschote', '30 g Butter', '# Für die Glasur', '120 g Butter', '200 g Puderzucker', '3 EL Sahne', '1 Prise Fleur de Sel', '80 g Haselnüsse, geröstet und grob gehackt']
        : ['# For the dough', '400 g flour', '250 g butter, soft', '200 g sugar', '4 eggs', '1 pack baking powder', '1 pinch salt', '200 ml milk', '1 tsp cinnamon', '# For the filling', '6 apples, tart', '2 tbsp lemon juice', '60 g brown sugar', '1 vanilla pod', '30 g butter', '# For the glaze', '120 g butter', '200 g icing sugar', '3 tbsp cream', '1 pinch flaky salt', '80 g hazelnuts, toasted and roughly chopped'],
      steps: de
        ? ['Den Ofen auf 175 °C vorheizen und drei Springformen mit Backpapier auslegen.', 'Butter und Zucker cremig schlagen, dann die Eier einzeln unterrühren, bis die Masse hell und luftig ist.', 'Mehl, Backpulver, Salz und Zimt mischen und abwechselnd mit der Milch unterheben.', 'Den Teig auf die Formen verteilen und 25 Minuten backen, bis ein Holzstäbchen sauber herauskommt.', 'Die Äpfel schälen, würfeln und mit Zitronensaft, braunem Zucker, Vanillemark und Butter weich schmoren.', 'Die Füllung abkühlen lassen, bis sie nur noch lauwarm ist.', 'Für die Glasur die Butter bräunen, bis sie nussig duftet, dann etwas abkühlen lassen.', 'Puderzucker, Sahne und Salz unter die Nussbutter rühren.', 'Die Böden mit der Füllung stapeln und die Glasur über den Kuchen laufen lassen.', 'Mit Haselnüssen bestreuen und mindestens eine Stunde ruhen lassen.']
        : ['Heat the oven to 175 °C and line three springform tins with baking paper.', 'Beat the butter and sugar until creamy, then add the eggs one at a time until the mixture is pale and airy.', 'Mix the flour, baking powder, salt and cinnamon and fold them in, taking turns with the milk.', 'Divide the batter between the tins and bake for 25 minutes, until a skewer comes out clean.', 'Peel and dice the apples and braise them with the lemon juice, brown sugar, vanilla seeds and butter until soft.', 'Leave the filling to cool until it is only just warm.', 'For the glaze, brown the butter until it smells nutty, then let it cool a little.', 'Stir the icing sugar, cream and salt into the brown butter.', 'Stack the layers with the filling between them and pour the glaze over the cake.', 'Scatter with hazelnuts and leave to rest for at least an hour.'],
    },
  ), [
    [1456, 41, 305, 4], [1793, 2, 0, 203], [774, 0, 200, 0], [286, 25, 1, 19], [8, 0, 4, 0], [0, 0, 0, 0], [122, 6, 10, 7], [7, 0, 2, 0],
    [562, 3, 149, 2], [7, 0, 2, 0], [228, 0, 59, 0], null, [215, 0, 0, 24],
    [860, 1, 0, 97], [778, 0, 200, 0], [155, 1, 1, 16], [0, 0, 0, 0], [503, 12, 13, 49],
  ]), cakeContents);
}

/** A recipe as an import would bring it, for the form's draft. */
export function importedRecipe(language: Language): RecipeInput {
  return long(language);
}

/** Only a title, as a quick note to self: no photo, no ingredients, no steps. */
function bare(language: Language): RecipeInput {
  return input({ title: language === 'de' ? 'Brot vom Bäcker aufbacken' : 'Warm up bakery bread' });
}

/**
 * Recipes with only one detail each besides their title, so the overview shows a row with every detail (`full`), with
 * none (`bare`) and with each one alone: a photo, a time, a source, a rating.
 */
const oneDetail: Record<string, (language: Language, photo: string) => RecipeInput> = {
  photoOnly: (language, photo) => input({ title: language === 'de' ? 'Tomatenbrot' : 'Tomato toast', imagePath: photo }),
  timeOnly: (language) => input({ title: language === 'de' ? 'Schnelles Fladenbrot' : 'Quick flatbread', prepTime: 5, cookTime: 15 }),
  sourceOnly: (language) =>
    input({
      title: language === 'de' ? 'Tante Rosas Zwetschgenkuchen' : 'Aunt Rosa’s plum cake',
      sourceNote: language === 'de' ? 'Tante Rosa' : 'Aunt Rosa',
    }),
  ratingOnly: (language) => input({ title: language === 'de' ? 'Mitternachtspasta' : 'Midnight pasta', rating: 5 }),
};

/** Adds the recipes of `oneDetail` that are missing, also to a profile filled before they existed. */
async function ensureOneDetail(repository: RecipeRepository, language: Language, recipes: Record<string, string>, photo: () => Promise<string>) {
  let added = false;
  for (const [key, make] of Object.entries(oneDetail)) {
    if (recipes[key] && (await repository.get(recipes[key]))) continue;
    recipes[key] = await repository.create(make(language, await photo()), null);
    added = true;
  }
  return added;
}

const fillers: Record<Language, [string, string, number][]> = {
  de: [
    ['Linsensuppe', 'suppe', 40], ['Ofengemüse mit Feta', 'vegetarisch', 45], ['Spaghetti aglio e olio', 'pasta', 15], ['Bananenbrot', 'backen', 60],
    ['Kürbisrisotto', 'vegetarisch', 35], ['Hähnchen mit Zitrone', 'fleisch', 50], ['Gurkensalat', 'salat', 10], ['Pfannkuchen', 'frühstück', 20],
    ['Chili sin Carne', 'vegetarisch', 45], ['Tomatensuppe', 'suppe', 30], ['Zimtschnecken', 'backen', 90], ['Kartoffelgratin', 'beilage', 70],
    ['Thai-Curry mit Tofu', 'vegetarisch', 30], ['Lachs aus dem Ofen', 'fisch', 25], ['Griechischer Salat', 'salat', 15], ['Overnight Oats', 'frühstück', 5],
    ['Gemüselasagne', 'pasta', 80], ['Apfelstrudel', 'backen', 75], ['Falafel mit Hummus', 'vegetarisch', 40], ['Minestrone', 'suppe', 45],
    ['Schnitzel mit Kartoffelsalat', 'fleisch', 50], ['Shakshuka grün', 'frühstück', 25], ['Pilzrahmsoße mit Knödeln', 'vegetarisch', 40], ['Fischtacos', 'fisch', 30],
    ['Couscous-Salat', 'salat', 20], ['Rote-Bete-Suppe', 'suppe', 50], ['Käsespätzle', 'vegetarisch', 40], ['Zitronenkuchen', 'backen', 65],
    ['Gefüllte Paprika', 'fleisch', 60], ['Granola', 'frühstück', 35], ['Pasta e fagioli', 'pasta', 35], ['Ratatouille', 'vegetarisch', 55],
    ['Bratkartoffeln', 'beilage', 30], ['Erbsensuppe mit Minze', 'suppe', 25], ['Brownies', 'backen', 40], ['Ofenlachs mit Spargel', 'fisch', 30],
  ],
  en: [
    ['Lentil soup', 'soup', 40], ['Roast vegetables with feta', 'vegetarian', 45], ['Spaghetti aglio e olio', 'pasta', 15], ['Banana bread', 'baking', 60],
    ['Pumpkin risotto', 'vegetarian', 35], ['Lemon chicken', 'meat', 50], ['Cucumber salad', 'salad', 10], ['Pancakes', 'breakfast', 20],
    ['Chili sin carne', 'vegetarian', 45], ['Tomato soup', 'soup', 30], ['Cinnamon rolls', 'baking', 90], ['Potato gratin', 'side', 70],
    ['Thai curry with tofu', 'vegetarian', 30], ['Baked salmon', 'fish', 25], ['Greek salad', 'salad', 15], ['Overnight oats', 'breakfast', 5],
    ['Vegetable lasagne', 'pasta', 80], ['Apple strudel', 'baking', 75], ['Falafel with hummus', 'vegetarian', 40], ['Minestrone', 'soup', 45],
    ['Schnitzel with potato salad', 'meat', 50], ['Green shakshuka', 'breakfast', 25], ['Mushroom sauce with dumplings', 'vegetarian', 40], ['Fish tacos', 'fish', 30],
    ['Couscous salad', 'salad', 20], ['Beetroot soup', 'soup', 50], ['Cheese spaetzle', 'vegetarian', 40], ['Lemon cake', 'baking', 65],
    ['Stuffed peppers', 'meat', 60], ['Granola', 'breakfast', 35], ['Pasta e fagioli', 'pasta', 35], ['Ratatouille', 'vegetarian', 55],
    ['Fried potatoes', 'side', 30], ['Pea soup with mint', 'soup', 25], ['Brownies', 'baking', 40], ['Salmon with asparagus', 'fish', 30],
  ],
};

/**
 * The tags of one of the many recipes: its own, and the clutter imports used to leave, so "Tidy up" on the Tags page
 * has something to do: tags that fit almost anything, and two words for the same thing.
 */
function fillerTags(tag: string, minutes: number, index: number, language: Language) {
  const de = language === 'de';
  const own = tag === (de ? 'suppe' : 'soup') && index % 2 ? (de ? 'suppen' : 'soups') : tag;
  const savoury = !['backen', 'baking', 'frühstück', 'breakfast'].includes(tag);
  return [own, ...(savoury ? [de ? 'abendessen' : 'dinner'] : []), ...(minutes <= 30 ? [de ? 'einfach' : 'easy'] : [])];
}

const cookbookNames: Record<Language, { weeknight: [string, string]; empty: [string, string]; more: string[] }> = {
  de: {
    weeknight: ['Unter der Woche', 'Schnell, satt, wenig Abwasch'],
    empty: ['Weihnachten', 'Plätzchen und das Menü für den Heiligabend'],
    more: ['Suppen', 'Backen am Sonntag', 'Für Gäste', 'Sommer', 'Frühstück', 'Omas Rezepte'],
  },
  en: {
    weeknight: ['Weeknight dinners', 'Quick, filling, few dishes to wash'],
    empty: ['Christmas', 'Cookies and the menu for Christmas Eve'],
    more: ['Soups', 'Sunday baking', 'For guests', 'Summer', 'Breakfast', 'Grandma’s recipes'],
  },
};

function readIds(): FixtureIds | null {
  try {
    const stored = localStorage.getItem(storageKey);
    return stored ? (JSON.parse(stored) as FixtureIds) : null;
  } catch {
    return null;
  }
}

/**
 * Fills the profile with the recipes and cookbooks for `data`, once (again if they were deleted since), and answers
 * their ids. Created in no collection: signed in, sync puts them into the account's own.
 */
export async function ensureFixtures(repository: RecipeRepository, data: AtlasData, language: Language): Promise<FixtureIds> {
  const known = readIds();
  if (data === 'none') return { recipes: {}, cookbooks: {} };
  if (known && (await repository.get(known.recipes.full ?? ''))) {
    if (await ensureOneDetail(repository, language, known.recipes, async () => repository.savePhoto(await samplePhoto()))) {
      localStorage.setItem(storageKey, JSON.stringify(known));
    }
    await ensureGroceries(repository, data, language, known);
    return known;
  }

  const photo = await repository.savePhoto(await samplePhoto());
  const recipes: Record<string, string> = {};
  // Oldest first, so the overview (newest first) starts with the ones that matter most
  if (data === 'many') {
    for (const [index, [title, tag, minutes]] of fillers[language].entries()) {
      const imagePath = index % 3 === 0 ? await repository.savePhoto(await samplePhoto()) : null;
      recipes[`filler${index}`] = await repository.create(
        input({ title, tags: fillerTags(tag, minutes, index, language), prepTime: Math.round(minutes / 3), cookTime: minutes - Math.round(minutes / 3), imagePath, rating: index % 5 === 0 ? 5 : null }),
        null,
      );
    }
  }
  // A title no drawing matches: it gets the pot
  recipes.plain = await repository.create(input({ title: language === 'de' ? 'Overnight Oats mit Beeren' : 'Overnight oats', prepTime: 5 }), null);
  // With the figures its page gave
  recipes.shakshuka = await repository.create(
    fromPage({ ...sampleRecipe(language), sourceUrl: 'https://www.example.com/shakshuka-with-feta', sourceNote: 'www.example.com', tags: ['veggie'] }, { kcal: 268, protein: 14, carbs: 14, fat: 17 }),
    null,
  );
  await ensureOneDetail(repository, language, recipes, async () => photo);
  recipes.bare = await repository.create(bare(language), null);
  recipes.long = await repository.create(long(language), null);
  recipes.full = await repository.create(full(language, photo), null);

  const names = cookbookNames[language];
  const cookbooks: Record<string, string> = {};
  cookbooks.weeknight = await repository.createCookbook({ name: names.weeknight[0], description: names.weeknight[1] }, null);
  cookbooks.empty = await repository.createCookbook({ name: names.empty[0], description: names.empty[1] }, null);
  for (const key of ['full', 'shakshuka', 'bare']) await repository.setCookbooks(recipes[key], [cookbooks.weeknight]);
  if (data === 'many') {
    const fillerIds = Object.keys(recipes).filter((key) => key.startsWith('filler'));
    for (const [index, name] of names.more.entries()) {
      const id = await repository.createCookbook({ name, description: null }, null);
      cookbooks[`more${index}`] = id;
      // Every cookbook gets a few, some with photos for their collage; the weeknight one all of them too, so it scrolls
      for (const key of fillerIds.slice(index * 6, index * 6 + 6)) await repository.setCookbooks(recipes[key], [id, cookbooks.weeknight]);
    }
  }

  const ids = { recipes, cookbooks };
  await ensureGroceries(repository, data, language, ids);
  try {
    localStorage.setItem(storageKey, JSON.stringify(ids));
  } catch {
    // Without storage it is filled again next time
  }
  return ids;
}

const groceryNames = {
  de: {
    // The last is long, to see a name wrap beside its box
    typed: ['2 l Milch', 'Kaffeebohnen', '1 Bund Petersilie', 'Glutenfreie Vollkorn-Dinkelspaghetti vom Wochenmarkt'],
    ticked: ['Brot', '6 Eier', 'Butter'],
    many: ['Äpfel', '500 g Joghurt', 'Haferflocken', 'Spülmittel', '3 Zitronen', 'Parmesan', '1 kg Kartoffeln', 'Basilikum', 'Reis', 'Tomaten'],
    before: ['Haferdrink', 'Bananen', 'Klopapier', 'Olivenöl', 'Zitronen', 'Parmesan', 'Reis', 'Milch', 'Mehl'],
  },
  en: {
    typed: ['2 l milk', 'Coffee beans', '1 bunch parsley', 'Gluten-free wholegrain spelt spaghetti from the market'],
    ticked: ['Bread', '6 eggs', 'Butter'],
    many: ['Apples', '500 g yoghurt', 'Oats', 'Washing-up liquid', '3 lemons', 'Parmesan', '1 kg potatoes', 'Basil', 'Rice', 'Tomatoes'],
    before: ['Oat milk', 'Bananas', 'Toilet paper', 'Olive oil', 'Lemons', 'Parmesan', 'Rice', 'Milk', 'Flour'],
  },
};

/**
 * A grocery list for the made-up recipes, once (again if it was emptied since): two recipes' ingredients, a few things
 * typed in, three ticked off, and things bought before for the suggestions.
 */
async function ensureGroceries(repository: RecipeRepository, data: AtlasData, language: Language, ids: FixtureIds) {
  if (data === 'none' || (await repository.listGroceries()).length) return;
  const names = groceryNames[language];
  const typed = (line: string) => ({ ...parseIngredientLine(line), recipeId: null, recipeTitle: null });
  const fromRecipe = async (key: string, take: number) => {
    const recipe = await repository.get(ids.recipes[key] ?? '');
    return recipe ? recipeGroceries(recipe).slice(0, take).map(({ key: _, ...input }) => input) : [];
  };
  await repository.addGroceries(names.ticked.map(typed), null);
  const ticked = (await repository.listGroceries()).map((item) => item.id);
  await repository.tickGroceries(ticked, true);
  await repository.addGroceries(
    data === 'few'
      ? [...(await fromRecipe('full', 2)), ...names.typed.slice(0, 3).map(typed)]
      : [
          ...(await fromRecipe('full', 6)),
          ...(await fromRecipe('shakshuka', 4)),
          ...names.typed.map(typed),
          ...(data === 'many' ? names.many.map(typed) : []),
        ],
    null,
  );
  remember(names.before.map((name) => ({ name, unit: '' })).reverse());
}

/** The sent recipes the atlas's sent-recipe page opens (`/sent/atlas-sample`, `-bare`, `-long`, `-anonymous`), as a link brings them. */
export async function atlasSentRecipe(language: Language, kind: string): Promise<SentRecipe> {
  const base = kind === 'bare' ? bare(language) : kind === 'long' ? long(language) : full(language, '');
  const now = new Date().toISOString();
  // Only the full one comes with its photo
  const photo = kind === 'bare' || kind === 'long' ? null : (await samplePhoto()).uri;
  return {
    // A link made by someone with no name has none to show
    senderName: kind === 'anonymous' ? '' : 'Andreas',
    photo,
    recipe: { ...base, id: 'atlas-sample', imagePath: null, notes: null, rating: null, collectionId: null, addedBy: null, cookbookIds: [], createdAt: now, updatedAt: now },
  };
}

/** Links added without a connection, one in each state but reading, for the overview's state with waiting links. */
export function queuedLinks(language: Language): QueuedLink[] {
  const addedAt = new Date().toISOString();
  const draft = { ...importedDraft, title: language === 'de' ? 'Zitronen-Ricotta-Pasta' : 'Lemon ricotta pasta' };
  return [
    { id: 'atlas-waiting', url: 'https://www.chefkoch.de/rezepte/1234/linsen-dal.html', addedAt, state: 'waiting' },
    { id: 'atlas-ready', url: 'https://cooking.example.com/lemon-ricotta-pasta', addedAt, state: 'ready', result: { draft, sourceUrl: 'https://cooking.example.com/lemon-ricotta-pasta' } },
    { id: 'atlas-limit', url: 'https://www.bbcgoodfood.com/recipes/shakshuka', addedAt, state: 'limit' },
    { id: 'atlas-failed', url: 'https://www.example.com/blog/our-trip', addedAt, state: 'failed' },
  ];
}

const importedDraft: ImportedDraft = { title: '', description: null, servings: null, prepTime: null, cookTime: null, ingredients: [], steps: [], imageUrl: null };
