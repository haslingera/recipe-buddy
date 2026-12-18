// Which drawing a recipe without a photo shows (approved in docs/mocks/dish-drawings.html): the words of its title are
// compared with each drawing's keywords, English and German, then the words of its tags; when nothing matches it is the
// pot. Nothing is stored: the drawing follows the title. Plain string work only (no lookbehind or named groups: Hermes).

export const dishKinds = [
  'bread',
  'cake',
  'muffin',
  'cookies',
  'star',
  'pie',
  'pancakes',
  'pizza',
  'pasta',
  'noodles',
  'soup',
  'stew',
  'pan',
  'salad',
  'rice',
  'curry',
  'burger',
  'sandwich',
  'taco',
  'fish',
  'chicken',
  'steak',
  'dumplings',
  'carrot',
  'tomato',
  'apple',
  'lemon',
  'egg',
  'cheese',
  'dessert',
  'icecream',
  'coffee',
  'drink',
  'jar',
  'pot',
] as const;

export type DishKind = (typeof dishKinds)[number];

/**
 * Each drawing's keywords, separated by spaces. A keyword longer than 3 letters also matches at the start or end of a
 * word (Apfel*kuchen*, *pizza*teig); one ending in "=" only as the whole word ("bake", so "baked beans" isn't a stew).
 */
const keywords: [DishKind, string][] = [
  // Bread
  ['bread', 'bread loaf bun roll focaccia brioche ciabatta baguette sourdough brot br\u00f6tchen zopf semmel laib'],
  // Cake
  ['cake', 'cake torte gateau g\u00e2teau cheesecake kuchen torte schichttorte'],
  // Muffins
  ['muffin', 'muffin cupcake scone k\u00fcchlein'],
  // Cookies
  ['cookies', 'cookie biscuit brownie flapjack keks kekse cookies'],
  // Christmas baking
  ['star', 'christmas gingerbread star pl\u00e4tzchen lebkuchen zimtstern zimtsterne vanillekipferl weihnacht weihnachten weihnachtsb\u00e4ckerei'],
  // Pie and tart
  ['pie', 'pie tart quiche crumble galette strudel tarte'],
  // Pancakes
  ['pancakes', 'pancake pancakes crepe cr\u00eape waffle waffles pfannkuchen palatschinken waffel waffeln kaiserschmarrn eierkuchen'],
  // Pizza
  ['pizza', 'pizza flatbread flammkuchen'],
  // Pasta
  ['pasta', 'pasta spaghetti penne linguine tagliatelle lasagne lasagna gnocchi macaroni nudeln sp\u00e4tzle k\u00e4sesp\u00e4tzle'],
  // Noodles and ramen
  ['noodles', 'ramen pho udon soba noodle noodles pad mie'],
  // Soup
  ['soup', 'soup broth chowder gazpacho bisque suppe br\u00fche k\u00fcrbissuppe'],
  // Stew and bakes
  ['stew', 'stew casserole chili goulash bake= braise ragout eintopf gulasch auflauf schmor gratin'],
  // Eggs in a pan
  ['pan', 'shakshuka omelette omelet frittata fried scrambled omelett spiegelei r\u00fchrei bauernfr\u00fchst\u00fcck'],
  // Salad
  ['salad', 'salad slaw poke salat'],
  // Rice
  ['rice', 'rice risotto paella pilaf biryani sushi reis'],
  // Curry
  ['curry', 'curry dal dhal korma tikka masala'],
  // Burger
  ['burger', 'burger burgers frikadelle frikadellen'],
  // Sandwich and toast
  ['sandwich', 'sandwich toast bagel panini stulle'],
  // Tacos and wraps
  ['taco', 'taco tacos burrito wrap wraps quesadilla fajita'],
  // Fish
  ['fish', 'fish salmon cod trout tuna prawn prawns shrimp seafood fisch lachs forelle kabeljau garnelen'],
  // Chicken
  ['chicken', 'chicken poultry wings turkey h\u00e4hnchen huhn h\u00fchner hendl pute'],
  // Meat
  ['steak', 'steak beef pork lamb roast schnitzel meatloaf fleisch braten rind schwein lamm'],
  // Dumplings
  ['dumplings', 'dumpling dumplings gyoza ravioli pierogi kn\u00f6del maultaschen teigtaschen'],
  // Vegetables
  ['carrot', 'vegetable vegetables veg veggie carrot carrots gem\u00fcse karotte karotten m\u00f6hre m\u00f6hren'],
  // Tomato and sauces
  ['tomato', 'tomato tomatoes sauce salsa ketchup tomate tomaten so\u00dfe sauce'],
  // Fruit
  ['apple', 'apple apples pear plum berry berries fruit apfel \u00e4pfel birne zwetschge zwetschgen pflaume obst beeren'],
  // Lemon
  ['lemon', 'lemon lime citrus orange zitrone zitronen limette orangen'],
  // Eggs
  ['egg', 'egg eggs breakfast ei eier fr\u00fchst\u00fcck'],
  // Cheese
  ['cheese', 'cheese fondue raclette k\u00e4se'],
  // Desserts
  ['dessert', 'pudding mousse trifle tiramisu dessert panna parfait nachtisch creme cr\u00e8me'],
  // Ice cream
  ['icecream', 'icecream gelato sorbet eis'],
  // Hot drinks
  ['coffee', 'coffee tea cocoa chai latte kaffee tee kakao gl\u00fchwein'],
  // Cold drinks
  ['drink', 'smoothie lemonade juice cocktail shake limonade saft bowle'],
  // Jars and spreads
  ['jar', 'jam chutney pesto pickle pickles dip hummus spread marmelade konfit\u00fcre aufstrich eingelegt'],
];

/** Drawings of an ingredient rather than a dish: a dish found anywhere in the title wins, so "Apfelkuchen" is a cake. */
const ingredients = new Set<DishKind>(['apple', 'lemon', 'tomato', 'carrot', 'egg', 'cheese']);

const matchers = keywords.map(([kind, words]) => ({
  kind,
  words: words.split(' ').map((raw) => (raw.endsWith('=') ? { word: raw.slice(0, -1), exact: true } : { word: raw, exact: false })),
}));

function wordsOf(text: string): string[] {
  let lower = text.toLowerCase();
  try {
    lower = lower.normalize('NFC');
  } catch {
    // Without normalize, letters typed as two characters simply don't match
  }
  return lower.split(/[^a-zäöüßàâçéèêëîïôûùœ]+/).filter(Boolean);
}

function kindOf(text: string): DishKind | null {
  // Of the matches: a dish beats an ingredient, a whole word beats part of one ("Pfannkuchen" is pancakes, not a cake),
  // and of two alike the later word, since a title usually names the dish last ("Chicken noodle soup", "Rice pudding")
  let best: { kind: DishKind; rank: number } | null = null;
  for (const word of wordsOf(text)) {
    for (const { kind, words } of matchers) {
      for (const { word: key, exact } of words) {
        const whole = word === key;
        if (!whole && (exact || key.length <= 3 || !(word.startsWith(key) || word.endsWith(key)))) continue;
        const rank = (ingredients.has(kind) ? 0 : 2) + (whole ? 1 : 0);
        if (!best || rank >= best.rank) best = { kind, rank };
      }
    }
  }
  return best?.kind ?? null;
}

/** The drawing for a recipe: from its title, else from its tags, else the pot. */
export function dishKind(title: string, tags: readonly string[] = []): DishKind {
  const fromTitle = kindOf(title);
  if (fromTitle) return fromTitle;
  for (const tag of tags) {
    const fromTag = kindOf(tag);
    if (fromTag) return fromTag;
  }
  return 'pot';
}
