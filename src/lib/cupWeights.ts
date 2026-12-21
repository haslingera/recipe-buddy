// What a US cup of a dry food weighs, so the metric view can say "200 g lentils" where a metric cook would weigh, not
// "235 ml lentils". Only foods whose cup has a dependable weight (flour, sugar, rice, lentils, oats, nuts, butter …);
// anything else measured in cups (liquids, chopped vegetables, cooked beans) stays a volume. Weights from King Arthur's
// ingredient weight chart and USDA FoodData Central, rounded. Pure, so it is tested with `npm test`.

type CupWeight = { grams: number; en: string[]; de: string[] };

const table: CupWeight[] = [
  // Flour and starch
  { grams: 125, en: ['flour', 'all-purpose flour', 'plain flour', 'bread flour', 'wheat flour', 'whole wheat flour', 'wholemeal flour', 'spelt flour', 'self-raising flour', 'self-rising flour'], de: ['mehl'] },
  { grams: 95, en: ['almond flour', 'ground almonds', 'almond meal'], de: ['gemahlene mandeln', 'mandelmehl'] },
  { grams: 90, en: ['oat flour'], de: ['hafermehl'] },
  { grams: 115, en: ['coconut flour'], de: ['kokosmehl'] },
  { grams: 160, en: ['rice flour'], de: ['reismehl'] },
  { grams: 125, en: ['cornstarch', 'cornflour', 'corn starch', 'potato starch'], de: ['speisestärke', 'stärke', 'maisstärke'] },
  { grams: 160, en: ['polenta', 'cornmeal', 'semolina'], de: ['polenta', 'maisgrieß', 'grieß'] },
  { grams: 85, en: ['cocoa', 'cocoa powder'], de: ['kakao', 'kakaopulver'] },
  // Sugar
  { grams: 200, en: ['sugar', 'white sugar', 'granulated sugar', 'caster sugar'], de: ['zucker'] },
  { grams: 220, en: ['brown sugar'], de: ['brauner zucker', 'rohrzucker'] },
  { grams: 120, en: ['powdered sugar', 'icing sugar', "confectioners' sugar", 'confectioners sugar'], de: ['puderzucker'] },
  // Grains and pulses, uncooked
  { grams: 185, en: ['rice'], de: ['reis'] },
  { grams: 170, en: ['quinoa'], de: ['quinoa'] },
  { grams: 175, en: ['couscous'], de: ['couscous'] },
  { grams: 140, en: ['bulgur'], de: ['bulgur'] },
  { grams: 200, en: ['barley', 'pearl barley'], de: ['graupen', 'gerste'] },
  { grams: 190, en: ['lentils', 'lentil'], de: ['linsen'] },
  { grams: 195, en: ['split peas'], de: ['schälerbsen', 'spalterbsen'] },
  { grams: 90, en: ['oats', 'rolled oats', 'oatmeal'], de: ['haferflocken'] },
  { grams: 110, en: ['breadcrumbs', 'bread crumbs'], de: ['semmelbrösel', 'paniermehl'] },
  { grams: 50, en: ['panko'], de: ['panko'] },
  // Nuts, seeds, dried fruit, chocolate
  { grams: 140, en: ['almonds'], de: ['mandeln'] },
  { grams: 120, en: ['walnuts'], de: ['walnüsse', 'walnusskerne'] },
  { grams: 110, en: ['pecans'], de: ['pekannüsse', 'pekannusskerne'] },
  { grams: 130, en: ['cashews'], de: ['cashews', 'cashewkerne', 'cashewnüsse'] },
  { grams: 135, en: ['hazelnuts'], de: ['haselnüsse', 'haselnusskerne'] },
  { grams: 145, en: ['peanuts'], de: ['erdnüsse', 'erdnusskerne'] },
  { grams: 135, en: ['pine nuts'], de: ['pinienkerne'] },
  { grams: 140, en: ['sunflower seeds', 'pumpkin seeds', 'pepitas'], de: ['sonnenblumenkerne', 'kürbiskerne'] },
  { grams: 145, en: ['sesame seeds', 'sesame'], de: ['sesam'] },
  { grams: 170, en: ['chia seeds'], de: ['chiasamen'] },
  { grams: 150, en: ['raisins', 'sultanas', 'dried cranberries'], de: ['rosinen', 'sultaninen', 'cranberrys'] },
  { grams: 85, en: ['shredded coconut', 'desiccated coconut', 'coconut flakes'], de: ['kokosraspeln', 'kokosflocken'] },
  { grams: 170, en: ['chocolate chips', 'chocolate chunks'], de: ['schokotropfen', 'schokostückchen', 'schokodrops'] },
  // Dairy and fats that metric recipes weigh
  { grams: 225, en: ['butter'], de: ['butter'] },
  { grams: 260, en: ['peanut butter'], de: ['erdnussbutter', 'erdnussmus'] },
  { grams: 245, en: ['yogurt', 'yoghurt', 'plain yogurt'], de: ['joghurt'] },
  { grams: 280, en: ['greek yogurt', 'greek yoghurt'], de: ['griechischer joghurt'] },
  { grams: 230, en: ['sour cream', 'cream cheese', 'mascarpone'], de: ['saure sahne', 'schmand', 'frischkäse', 'mascarpone'] },
  { grams: 245, en: ['ricotta'], de: ['ricotta'] },
  { grams: 225, en: ['cottage cheese'], de: ['hüttenkäse'] },
  { grams: 245, en: ['quark'], de: ['quark', 'magerquark'] },
  { grams: 100, en: ['parmesan', 'parmesan cheese', 'grated parmesan', 'pecorino'], de: ['parmesan', 'pecorino'] },
  { grams: 115, en: ['cheddar', 'cheddar cheese', 'mozzarella', 'mozzarella cheese', 'shredded cheese', 'grated cheese', 'gruyère', 'gruyere'], de: ['reibekäse', 'geriebener käse', 'cheddar', 'mozzarella', 'gruyère'] },
];

const words = (text: string) => text.toLowerCase().replace(/[.;:!?"“”]/g, ' ').split(/[\s\-–]+/).filter(Boolean);

// Every name as its words, the longest first, so "brown sugar" is found before "sugar"
const keys = table
  .flatMap(({ grams, en, de }) => [...en.map((name) => ({ grams, words: words(name), compound: false })), ...de.map((name) => ({ grams, words: words(name), compound: true }))])
  .sort((a, b) => b.words.join(' ').length - a.words.join(' ').length);

/**
 * The grams of one US cup of the ingredient called `name`, or null when it isn't a dry food with a dependable weight.
 * Only the name's last word before a comma or bracket counts (the thing itself: "lentils, washed" is lentils, "rice
 * milk" is milk), in German also as the end of a compound ("Weizenmehl", "Basmatireis").
 */
export function gramsPerCup(name: string): number | null {
  // A flour's type after its name ("Weizenmehl Type 405") isn't the thing
  const head = words(name.split(/[,(]/)[0] ?? '').join(' ').replace(/ typ(e)? \d+$/, '').split(' ').filter(Boolean);
  // A cup of cooked rice or lentils weighs less than a cup of dry ones, and how much less varies
  if (!head.length || head.some((word) => word === 'cooked' || word.startsWith('gekocht'))) return null;
  for (const key of keys) {
    const n = key.words.length;
    if (head.length < n) continue;
    const tail = head.slice(head.length - n);
    const before = key.words.slice(0, -1);
    const last = key.words[n - 1];
    if (!before.every((word, index) => tail[index] === word)) continue;
    const word = tail[n - 1];
    if (word === last || (key.compound && word.endsWith(last))) return key.grams;
  }
  return null;
}
