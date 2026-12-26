// Made-up conversations in Just cook for the screen atlas and the dev panel's knob: shown, never kept.
import { estimated } from '@/lib/atlas/fixtures';
import { nothingKnown, type Card, type Chat, type Idea, type KeptIdea, type Known, type Message, type Stage } from '@/lib/justCook/chat';
import { quiet, type ChatState } from '@/lib/justCook/useChat';
import type { RecipeProblem } from '@/lib/justCook/useIdeaRecipe';
import { recipeFromDraft } from '@/lib/linkImport';
import type { ImportedDraft } from '@/lib/recipeImport/jsonLd';

type Language = 'de' | 'en';
export type JustCookSample = { chat: Chat; state: ChatState; text?: string };

const known: Record<Language, Known> = {
  en: { ...nothingKnown, have: ['carrots', 'broccoli', 'tofu', 'rice'], place: 'Thai', shopping: true },
  de: { ...nothingKnown, have: ['Karotten', 'Brokkoli', 'Tofu', 'Reis'], place: 'Thailändisch', shopping: true },
};

const ideas: Record<Language, Idea[]> = {
  en: [
    { title: 'Coconut curry with tofu, carrots and broccoli', minutes: 35, note: 'Creamy, and as hot as you like.', kind: 'curry', buy: ['coconut milk', 'limes'] },
    { title: 'Fried rice with broccoli, tofu and lime', minutes: 20, note: 'All in one very hot pan.', kind: 'rice', buy: ['limes'] },
    { title: 'Coconut soup with tofu, carrots and rice', minutes: 30, note: 'Sour, creamy and light.', kind: 'soup', buy: ['coconut milk', 'limes'] },
  ],
  de: [
    { title: 'Kokoscurry mit Tofu, Karotten und Brokkoli', minutes: 35, note: 'Cremig, und so scharf, wie du willst.', kind: 'curry', buy: ['Kokosmilch', 'Limetten'] },
    { title: 'Gebratener Reis mit Brokkoli, Tofu und Limette', minutes: 20, note: 'Alles in einer sehr heißen Pfanne.', kind: 'rice', buy: ['Limetten'] },
    { title: 'Kokossuppe mit Tofu, Karotten und Reis', minutes: 30, note: 'Sauer, cremig und leicht.', kind: 'soup', buy: ['Kokosmilch', 'Limetten'] },
  ],
};
const milder: Record<Language, Idea[]> = {
  en: [
    { title: 'Tofu in mild coconut sauce with carrots', minutes: 25, note: 'Sweet and gentle, with rice.', kind: 'curry', buy: ['coconut milk'] },
    { title: 'Fried rice with broccoli and crisp onions', minutes: 20, note: 'Quick, in one pan.', kind: 'rice', buy: [] },
    { title: 'Coconut rice soup with carrots', minutes: 30, note: 'Soft, with a little lime.', kind: 'soup', buy: ['coconut milk', 'limes'] },
  ],
  de: [
    { title: 'Tofu in milder Kokossoße mit Karotten', minutes: 25, note: 'Süß und sanft, mit Reis.', kind: 'curry', buy: ['Kokosmilch'] },
    { title: 'Gebratener Reis mit Brokkoli und Röstzwiebeln', minutes: 20, note: 'Schnell, in einer Pfanne.', kind: 'rice', buy: [] },
    { title: 'Kokos-Reissuppe mit Karotten', minutes: 30, note: 'Weich, mit etwas Limette.', kind: 'soup', buy: ['Kokosmilch', 'Limetten'] },
  ],
};
const kept = (language: Language, list: Record<Language, Idea[]>, from = 0): KeptIdea[] => list[language].map((idea, index) => ({ ...idea, id: `atlas-${from + index}`, about: known[language] }));

const card = (kind: 'meal' | 'interesting', names: (string | null)[]): Card => ({
  kind,
  rows: (kind === 'meal' ? (['vegetable', 'protein', 'carbs'] as const) : (['fat', 'acid', 'crunch'] as const)).map((part, index) => ({ part, name: names[index] })),
});

type Said = Omit<Message, 'id' | 'from'> | string;
type Step = { me: string; app: Said };
type Script = Record<'home' | 'place' | 'shop' | 'carbs' | 'agreed' | 'why' | 'milder' | 'question' | 'once' | 'offTopic', Step> & {
  taste: string;
  failed: string;
  more: string;
  typing: string;
  answers: { meal: string[]; interesting: string[]; why: string[]; taste: string[]; question: string[]; once: string[] };
};

const scripts: Record<Language, Script> = {
  en: {
    home: { me: 'Carrots, broccoli and tofu', app: 'Where to tonight? Any place you like, or a mood.' },
    place: { me: 'Thai', app: 'Thai it is. Can you still go shopping, or only what’s at home?' },
    shop: { me: 'I can go shopping', app: { text: 'Then let’s build it. Three things make a dish filling, and you have two of them. What soaks up the sauce?', card: card('meal', ['carrots and broccoli', 'tofu', null]) } },
    carbs: { me: 'Rice, I still have some', app: { text: 'Rice it is. Now three things that make it interesting. For Thai I’d take these:', card: card('interesting', ['coconut milk', 'limes', 'fried onions']) } },
    agreed: {
      me: 'Sounds good',
      app: {
        text: 'Last, the taste. Spices work best as a small group that belongs together. Which one, and is anything of it missing in your cupboard?',
        card: { kind: 'taste', groups: [{ name: 'Warm, like a curry', spices: 'Curry powder, ginger, chilli' }, { name: 'Fresh and green', spices: 'Lemongrass, Thai basil, lime leaves' }, { name: 'Salty and deep', spices: 'Soy sauce, garlic, sesame oil' }] },
      },
    },
    taste: 'Like a curry, I have all of it',
    why: { me: 'Why something sour?', app: 'Coconut milk is rich and a little sweet. A squeeze of lime at the end cuts through it, so the last bite tastes as fresh as the first. A spoon of vinegar does the same.' },
    milder: { me: 'Milder please, the kids are eating too', app: 'Milder, and easy to like:' },
    question: { me: 'Can I make the curry without coconut milk?', app: 'Yes. Stir some cream or yoghurt in at the end, off the heat. It turns out milder and a little sour. Shall I change the idea?' },
    once: {
      me: 'Leeks, eggs and walnuts, something Georgian, and I’m not going shopping',
      app: { text: 'Georgian, with nothing to buy. The walnuts will bring the crunch later. What do you have to go with it?', card: card('meal', ['leeks', 'eggs', null]) },
    },
    offTopic: { me: 'Will it rain tomorrow?', app: 'That I can’t tell you, I only know my way around the kitchen. What do you have at home?' },
    failed: 'Leeks and eggs, something Georgian',
    more: 'Something with noodles',
    typing: 'Leeks and eggs, not too',
    answers: { meal: ['Rice', 'Rice noodles', 'Glass noodles'], interesting: ['Why something sour?', 'No crunch'], why: ['No crunch'], taste: ['Like a curry', 'Fresh and green', 'Salty and deep'], question: ['Yes, change it', 'No, keep it'], once: ['Bread', 'Potatoes', 'Nothing'] },
  },
  de: {
    home: { me: 'Karotten, Brokkoli und Tofu', app: 'Wohin geht es heute? Egal welches Land, oder eine Stimmung.' },
    place: { me: 'Thailändisch', app: 'Gut, Thailand. Gehst du noch einkaufen, oder nur, was da ist?' },
    shop: { me: 'Einkaufen geht', app: { text: 'Dann bauen wir es. Drei Dinge machen satt, und zwei hast du schon. Was saugt die Soße auf?', card: card('meal', ['Karotten und Brokkoli', 'Tofu', null]) } },
    carbs: { me: 'Reis, davon ist noch was da', app: { text: 'Gut, Reis. Jetzt drei Dinge, die es spannend machen. Für Thailand würde ich die nehmen:', card: card('interesting', ['Kokosmilch', 'Limetten', 'Röstzwiebeln']) } },
    agreed: {
      me: 'Klingt gut',
      app: {
        text: 'Zum Schluss der Geschmack. Gewürze wirken am besten als kleine Gruppe, die zusammengehört. Welche soll es sein, und fehlt dir etwas davon?',
        card: { kind: 'taste', groups: [{ name: 'Warm, wie ein Curry', spices: 'Currypulver, Ingwer, Chili' }, { name: 'Frisch und grün', spices: 'Zitronengras, Thai-Basilikum, Limettenblätter' }, { name: 'Salzig und kräftig', spices: 'Sojasoße, Knoblauch, Sesamöl' }] },
      },
    },
    taste: 'Wie ein Curry, hab alles da',
    why: { me: 'Warum was Saures?', app: 'Kokosmilch ist schwer und ein wenig süß. Ein Spritzer Limette am Schluss hält dagegen, so schmeckt der letzte Bissen so frisch wie der erste. Ein Löffel Essig kann das auch.' },
    milder: { me: 'Bitte milder, die Kinder essen mit', app: 'Milder, und für alle etwas:' },
    question: { me: 'Geht das Curry auch ohne Kokosmilch?', app: 'Ja. Rühr am Schluss etwas Sahne oder Joghurt unter, nicht mehr auf der heißen Platte. Es wird milder und ein wenig sauer. Soll ich die Idee ändern?' },
    once: {
      me: 'Lauch, Eier und Walnüsse, was Georgisches, und einkaufen gehe ich nicht',
      app: { text: 'Georgisch, ganz ohne Einkauf. Die Walnüsse sorgen später für Biss. Was gibt es dazu?', card: card('meal', ['Lauch', 'Eier', null]) },
    },
    offTopic: { me: 'Regnet es morgen?', app: 'Das weiß ich leider nicht, ich kenne mich nur in der Küche aus. Was hast du zu Hause?' },
    failed: 'Lauch und Eier, was Georgisches',
    more: 'Was mit Nudeln',
    typing: 'Lauch und Eier, nicht zu',
    answers: { meal: ['Reis', 'Reisnudeln', 'Glasnudeln'], interesting: ['Warum was Saures?', 'Nichts Knuspriges'], why: ['Nichts Knuspriges'], taste: ['Wie ein Curry', 'Frisch und grün', 'Salzig und kräftig'], question: ['Ja, ändern', 'Nein, so lassen'], once: ['Brot', 'Kartoffeln', 'Nichts'] },
  },
};

const leadIn = { en: 'With carrots, broccoli, tofu and rice, warm like a curry:', de: 'Mit Karotten, Brokkoli, Tofu und Reis, warm wie ein Curry:' };

type Made = { said: (Step | string)[]; stage?: Stage; answers?: string[]; talked?: boolean; state?: Partial<ChatState>; text?: string };

function made(language: Language): Record<string, Made> {
  const { home, place, shop, carbs, agreed, taste, why, milder: less, question, once, offTopic, failed, more, typing, answers } = scripts[language];
  const tasted = [home, place, shop, carbs, agreed];
  const all = [...tasted, { me: taste, app: { text: leadIn[language], ideas: kept(language, ideas) } }];
  return {
    start: { said: [] },
    typing: { said: [], text: typing },
    where: { said: [home], stage: 'where' },
    shop: { said: [home, place], stage: 'shop' },
    meal: { said: [home, place, shop], stage: 'meal', answers: answers.meal },
    interesting: { said: [home, place, shop, carbs], stage: 'interesting', answers: answers.interesting },
    why: { said: [home, place, shop, carbs, why], stage: 'interesting', answers: answers.why, talked: true },
    taste: { said: tasted, stage: 'taste', answers: answers.taste },
    thinking: { said: [home, place, shop, carbs.me], stage: 'meal', state: { asking: true } },
    waiting: { said: [...tasted, taste], stage: 'taste', state: { asking: true, ideasNow: true } },
    ideas: { said: all, stage: 'ideas' },
    changed: { said: [...all, { me: less.me, app: { text: less.app as string, ideas: kept(language, milder, 3) } }], stage: 'ideas' },
    question: { said: [...all, question], stage: 'ideas', answers: answers.question, talked: true },
    once: { said: [once], stage: 'meal', answers: answers.once },
    offTopic: { said: [offTopic] },
    failed: { said: [failed], state: { problem: 'failed' } },
    limit: { said: [...all, more], stage: 'ideas', state: { problem: 'limit' } },
  };
}

export function justCookSample(value: string | undefined, language: Language): JustCookSample | null {
  const found = value ? made(language)[value] : undefined;
  if (!found) return null;
  const messages = found.said.flatMap((each, index): Message[] => {
    if (typeof each === 'string') return [{ id: `me-${index}`, from: 'me', text: each }];
    const app = typeof each.app === 'string' ? { text: each.app } : each.app;
    return [{ id: `me-${index}`, from: 'me', text: each.me }, { id: `app-${index}`, from: 'app', ...app }];
  });
  return {
    chat: { seed: 0, messages, known: found.stage ? known[language] : nothingKnown, stage: found.stage ?? 'home', answers: found.answers ?? [], talked: found.talked ?? false },
    state: { ...quiet, ...found.state },
    text: found.text,
  };
}

const recipes: Record<Language, Pick<ImportedDraft, 'ingredients' | 'steps' | 'tags'>> = {
  en: {
    ingredients: ['200 g tofu, in cubes', '2 carrots, sliced thinly', '250 g broccoli, in small florets', '400 ml coconut milk', '1 tbsp ginger, grated', '1 chilli, sliced', '1 tbsp curry powder', '2 limes', 'jasmine rice, to serve'],
    steps: [
      'Fry the ginger and chilli in a little oil for a minute, until it smells good. Add the carrots and stir for 3 minutes.',
      'Pour in the coconut milk and curry powder and let it simmer for 8 minutes, until the carrots are nearly soft.',
      'Add the broccoli and tofu and cook for 5 more minutes. The broccoli should still have a bite.',
      'Take it off the heat, squeeze in the limes and serve with the rice.',
    ],
    tags: ['curry'],
  },
  de: {
    ingredients: ['200 g Tofu, gewürfelt', '2 Karotten, in dünnen Scheiben', '250 g Brokkoli, in kleinen Röschen', '400 ml Kokosmilch', '1 EL Ingwer, gerieben', '1 Chili, in Ringen', '1 EL Currypulver', '2 Limetten', 'Jasminreis, zum Servieren'],
    steps: [
      'Ingwer und Chili in etwas Öl eine Minute anbraten, bis es duftet. Die Karotten dazugeben und 3 Minuten rühren.',
      'Kokosmilch und Currypulver dazugeben und 8 Minuten köcheln lassen, bis die Karotten fast weich sind.',
      'Brokkoli und Tofu hineingeben und noch 5 Minuten garen. Der Brokkoli soll noch Biss haben.',
      'Vom Herd nehmen, die Limetten hineinpressen und mit dem Reis servieren.',
    ],
    tags: ['curry'],
  },
};
// By line, for both servings
const nutrition: Parameters<typeof estimated>[1] = [[290, 32, 4, 17], [49, 1, 12, 0.3], [85, 7, 17, 0.9], [790, 8, 11, 84], [5, 0.1, 1, 0], [6, 0.3, 1.3, 0.1], [20, 0.9, 3.5, 0.9], [40, 0.9, 14, 0.3], [0, 0, 0, 0]];
const stepIngredients = [[4, 5, 1], [3, 6], [2, 0], [7, 8]];

/** One of the made-up ideas (`atlas-0` …) on its own page, in the state the knob says. */
export function atlasIdea(id: string, language: 'de' | 'en', state: string | undefined): { idea: KeptIdea | null; problem: RecipeProblem | null } {
  const all = [...kept(language, ideas), ...kept(language, milder, 3)];
  const idea = all[Number(id.split('-')[1])] ?? all[0];
  if (state === 'gone') return { idea: null, problem: null };
  if (state === 'failed' || state === 'offline' || state === 'limit') return { idea, problem: state };
  if (state === 'writing') return { idea, problem: null };
  const { ingredients, steps, tags } = recipes[language];
  const draft: ImportedDraft = { title: idea.title, description: idea.note, servings: 2, prepTime: 10, cookTime: idea.minutes - 10, ingredients, steps, stepIngredients, tags, imageUrl: null, language };
  const recipe = estimated(recipeFromDraft(draft, null), nutrition);
  return { idea: { ...idea, recipe, ...(state === 'saved' ? { savedId: 'atlas-saved' } : {}) }, problem: null };
}
