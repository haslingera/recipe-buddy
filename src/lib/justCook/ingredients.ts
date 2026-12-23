// What Just cook knows about food: the part an ingredient plays in a dish, and what it goes well with. Made by hand and
// on the device, so the steps answer at once and without a connection. Anything it doesn't know can still be typed; it
// goes along to the ideas without a part. In each part the everyday things come first: that is the order suggestions
// keep when several go equally well.
import type { FoodContent } from '@/types/recipe';

export const parts = ['vegetable', 'protein', 'carbs', 'fat', 'acid', 'crunch'] as const;
export type Part = (typeof parts)[number];

export type KnownIngredient = {
  id: string;
  /** As it reads in a line: lower case in English, German nouns with their capital. */
  en: string;
  de: string;
  /** What it brings to a dish, its main part first (tomatoes are a vegetable, and sour). */
  parts: Part[];
  /** Goes well with these. Said on one side only; it counts both ways. */
  goes: string[];
  contains?: FoodContent[];
  /** Other names it is bought or typed under, in either language. */
  also?: string[];
};

export const ingredients: KnownIngredient[] = [
  // Vegetables
  { id: 'tomato', en: 'tomatoes', de: 'Tomaten', parts: ['vegetable', 'acid'], goes: ['egg', 'whiteBeans', 'lentils', 'chickpeas', 'feta', 'mozzarella', 'parmesan', 'bread', 'pasta', 'oliveOil', 'breadcrumbs', 'aubergine', 'courgette', 'celeriac', 'mince', 'tuna'], also: ['tomato', 'cherry tomatoes', 'tinned tomatoes', 'chopped tomatoes', 'passata', 'Tomate', 'Kirschtomaten', 'Cocktailtomaten', 'Dosentomaten', 'Rispentomaten', 'Paradeiser', 'Passierte Tomaten'] },
  { id: 'carrot', en: 'carrots', de: 'Karotten', parts: ['vegetable'], goes: ['lentils', 'chickpeas', 'chicken', 'potato', 'rice', 'tahini', 'butter', 'orange', 'lemon', 'yoghurt', 'sunflowerSeeds', 'almonds'], also: ['carrot', 'Karotte', 'Möhren', 'Möhre', 'Gelbe Rüben'] },
  { id: 'onion', en: 'onions', de: 'Zwiebeln', parts: ['vegetable'], goes: ['lentils', 'mince', 'egg', 'potato', 'butter', 'vinegar', 'sausage'], also: ['onion', 'red onions', 'shallots', 'Zwiebel', 'Rote Zwiebeln', 'Schalotten'] },
  { id: 'spinach', en: 'spinach', de: 'Spinat', parts: ['vegetable'], goes: ['egg', 'chickpeas', 'salmon', 'feta', 'cream', 'pasta', 'potato', 'lemon', 'pineNuts', 'yoghurt'], also: ['baby spinach', 'frozen spinach', 'Blattspinat', 'Babyspinat'] },
  { id: 'pepper', en: 'peppers', de: 'Paprika', parts: ['vegetable'], goes: ['egg', 'chickpeas', 'chicken', 'mince', 'blackBeans', 'feta', 'rice', 'couscous', 'lime'], also: ['red pepper', 'red peppers', 'bell pepper', 'bell peppers', 'Paprikaschoten', 'Rote Paprika', 'Spitzpaprika'] },
  { id: 'courgette', en: 'courgettes', de: 'Zucchini', parts: ['vegetable'], goes: ['egg', 'halloumi', 'whiteBeans', 'feta', 'parmesan', 'pasta', 'lemon', 'breadcrumbs', 'pineNuts'], also: ['courgette', 'zucchini'] },
  { id: 'mushroom', en: 'mushrooms', de: 'Champignons', parts: ['vegetable'], goes: ['egg', 'chicken', 'tofu', 'cream', 'butter', 'parmesan', 'pasta', 'polenta', 'potato', 'walnuts', 'whiteWine'], also: ['mushroom', 'Pilze', 'Schwammerl', 'Kräuterseitlinge', 'oyster mushrooms'] },
  { id: 'broccoli', en: 'broccoli', de: 'Brokkoli', parts: ['vegetable'], goes: ['tofu', 'salmon', 'chicken', 'noodles', 'pasta', 'parmesan', 'sesame', 'almonds', 'lemon', 'cream'], also: ['Broccoli', 'tenderstem'] },
  { id: 'cauliflower', en: 'cauliflower', de: 'Blumenkohl', parts: ['vegetable'], goes: ['chickpeas', 'lentils', 'egg', 'tahini', 'butter', 'potato', 'breadcrumbs', 'almonds', 'lemon', 'coconutMilk'], also: ['Karfiol'] },
  { id: 'celeriac', en: 'celeriac', de: 'Knollensellerie', parts: ['vegetable'], goes: ['egg', 'whiteBeans', 'lentils', 'sausage', 'feta', 'butter', 'cream', 'potato', 'bread', 'lemon', 'walnuts', 'breadcrumbs', 'apple'], also: ['Sellerie', 'celery root', 'Sellerieknolle'] },
  { id: 'leek', en: 'leeks', de: 'Lauch', parts: ['vegetable'], goes: ['egg', 'whiteBeans', 'salmon', 'mince', 'cream', 'butter', 'potato', 'mustard', 'breadcrumbs'], also: ['leek', 'Porree'] },
  { id: 'squash', en: 'squash', de: 'Kürbis', parts: ['vegetable'], goes: ['chickpeas', 'lentils', 'feta', 'coconutMilk', 'rice', 'pumpkinSeeds', 'lime', 'butter'], also: ['pumpkin', 'butternut squash', 'butternut', 'Hokkaido', 'Butternusskürbis', 'Hokkaidokürbis'] },
  { id: 'aubergine', en: 'aubergine', de: 'Aubergine', parts: ['vegetable'], goes: ['chickpeas', 'lentils', 'mince', 'tahini', 'mozzarella', 'yoghurt', 'couscous', 'bread', 'lemon'], also: ['aubergines', 'eggplant', 'Auberginen', 'Melanzani'] },
  { id: 'cabbage', en: 'cabbage', de: 'Weißkohl', parts: ['vegetable'], goes: ['mince', 'sausage', 'tofu', 'egg', 'noodles', 'potato', 'butter', 'vinegar', 'sesame', 'apple'], also: ['white cabbage', 'pointed cabbage', 'Kohl', 'Weißkraut', 'Spitzkohl', 'Kraut'] },
  { id: 'fennel', en: 'fennel', de: 'Fenchel', parts: ['vegetable'], goes: ['salmon', 'whiteBeans', 'sausage', 'parmesan', 'oliveOil', 'potato', 'orange', 'lemon', 'almonds'], also: ['fennel bulb', 'Fenchelknolle'] },
  { id: 'greenBeans', en: 'green beans', de: 'Grüne Bohnen', parts: ['vegetable'], goes: ['egg', 'tuna', 'potato', 'butter', 'feta', 'almonds', 'vinegar'], also: ['Fisolen', 'Buschbohnen'] },
  { id: 'peas', en: 'peas', de: 'Erbsen', parts: ['vegetable'], goes: ['egg', 'salmon', 'feta', 'cream', 'butter', 'rice', 'pasta', 'lemon'], also: ['frozen peas', 'Tiefkühlerbsen'] },
  { id: 'beetroot', en: 'beetroot', de: 'Rote Bete', parts: ['vegetable'], goes: ['lentils', 'feta', 'yoghurt', 'potato', 'vinegar', 'orange', 'walnuts'], also: ['beets', 'Rote Beete', 'Rote Rüben', 'Rohnen'] },
  { id: 'sweetPotato', en: 'sweet potatoes', de: 'Süßkartoffeln', parts: ['vegetable', 'carbs'], goes: ['blackBeans', 'chickpeas', 'lentils', 'feta', 'coconutMilk', 'lime', 'peanuts'], also: ['sweet potato', 'Süßkartoffel'] },
  { id: 'kale', en: 'kale', de: 'Grünkohl', parts: ['vegetable'], goes: ['whiteBeans', 'sausage', 'parmesan', 'potato', 'lemon', 'almonds', 'apple'], also: ['cavolo nero', 'Schwarzkohl'] },
  { id: 'chard', en: 'chard', de: 'Mangold', parts: ['vegetable'], goes: ['whiteBeans', 'lentils', 'egg', 'feta', 'pasta', 'lemon', 'pineNuts'], also: ['Swiss chard'] },

  // What keeps you full
  { id: 'egg', en: 'eggs', de: 'Eier', parts: ['protein'], goes: ['bread', 'potato', 'butter', 'feta', 'rice'], contains: ['eggs'], also: ['egg', 'Ei', 'free-range eggs', 'Bio-Eier', 'Freilandeier'] },
  { id: 'chickpeas', en: 'chickpeas', de: 'Kichererbsen', parts: ['protein'], goes: ['tahini', 'couscous', 'lemon', 'yoghurt', 'coconutMilk', 'rice', 'feta'], also: ['chick peas'] },
  { id: 'lentils', en: 'lentils', de: 'Linsen', parts: ['protein'], goes: ['rice', 'feta', 'vinegar', 'yoghurt', 'coconutMilk', 'sausage', 'potato'], also: ['red lentils', 'Rote Linsen', 'Berglinsen', 'Belugalinsen', 'Tellerlinsen'] },
  { id: 'whiteBeans', en: 'white beans', de: 'Weiße Bohnen', parts: ['protein'], goes: ['bread', 'oliveOil', 'parmesan', 'lemon', 'sausage', 'pasta'], also: ['cannellini beans', 'butter beans', 'haricot beans', 'Cannellini-Bohnen', 'Riesenbohnen'] },
  { id: 'chicken', en: 'chicken', de: 'Hähnchen', parts: ['protein'], goes: ['rice', 'potato', 'lemon', 'yoghurt', 'cream', 'coconutMilk', 'couscous', 'butter'], contains: ['meat'], also: ['chicken breast', 'chicken thighs', 'Hähnchenbrust', 'Hähnchenschenkel', 'Hühnerbrust', 'Huhn', 'Hendl', 'turkey', 'Pute', 'Truthahn', 'duck', 'Ente'] },
  { id: 'tofu', en: 'tofu', de: 'Tofu', parts: ['protein'], goes: ['rice', 'noodles', 'sesameOil', 'lime', 'coconutMilk', 'sesame', 'peanuts'], contains: ['soy'], also: ['smoked tofu', 'Räuchertofu', 'tempeh'] },
  { id: 'mince', en: 'mince', de: 'Hackfleisch', parts: ['protein'], goes: ['pasta', 'potato', 'rice', 'yoghurt', 'parmesan', 'bread'], contains: ['meat'], also: ['beef mince', 'ground beef', 'pork mince', 'Hack', 'Rinderhack', 'Faschiertes', 'beef', 'Rindfleisch', 'steak', 'lamb', 'Lammfleisch', 'pork', 'Schweinefleisch', 'pork chops', 'Schweinekoteletts'] },
  { id: 'salmon', en: 'salmon', de: 'Lachs', parts: ['protein'], goes: ['potato', 'rice', 'lemon', 'cream', 'butter', 'mustard'], contains: ['fish'], also: ['salmon fillets', 'Lachsfilet', 'smoked salmon', 'Räucherlachs', 'cod', 'Kabeljau', 'fish', 'Fisch', 'trout', 'Forelle', 'fish fingers', 'Fischstäbchen'] },
  { id: 'tuna', en: 'tuna', de: 'Thunfisch', parts: ['protein'], goes: ['pasta', 'oliveOil', 'lemon', 'bread', 'potato'], contains: ['fish'], also: ['tinned tuna', 'sardines', 'Sardinen', 'anchovies', 'Sardellen', 'mackerel', 'Makrele'] },
  { id: 'halloumi', en: 'halloumi', de: 'Halloumi', parts: ['protein', 'fat'], goes: ['couscous', 'lemon', 'oliveOil', 'bread', 'yoghurt'], contains: ['dairy'], also: ['grilling cheese', 'Grillkäse'] },
  { id: 'blackBeans', en: 'black beans', de: 'Schwarze Bohnen', parts: ['protein'], goes: ['rice', 'lime', 'avocado', 'yoghurt'], also: ['kidney beans', 'Kidneybohnen'] },
  { id: 'sausage', en: 'sausages', de: 'Würstchen', parts: ['protein'], goes: ['potato', 'mustard', 'bread', 'pasta'], contains: ['meat'], also: ['sausage', 'chorizo', 'Bratwurst', 'Wurst', 'Bratwürste', 'ham', 'Schinken', 'bacon', 'Speck', 'salami', 'pancetta', 'Kochschinken', 'Rohschinken'] },
  { id: 'prawns', en: 'prawns', de: 'Garnelen', parts: ['protein'], goes: ['rice', 'noodles', 'pasta', 'lime', 'lemon', 'butter', 'coconutMilk', 'tomato', 'courgette'], contains: ['fish'], also: ['shrimp', 'king prawns', 'Shrimps'] },

  // What soaks up the sauce
  { id: 'potato', en: 'potatoes', de: 'Kartoffeln', parts: ['carbs'], goes: ['butter', 'cream', 'yoghurt', 'vinegar'], also: ['potato', 'new potatoes', 'Kartoffel', 'Erdäpfel'] },
  { id: 'rice', en: 'rice', de: 'Reis', parts: ['carbs'], goes: ['lime', 'coconutMilk', 'yoghurt', 'sesame'], also: ['basmati rice', 'jasmine rice', 'risotto rice', 'Basmatireis', 'Jasminreis', 'Risottoreis'] },
  { id: 'pasta', en: 'pasta', de: 'Nudeln', parts: ['carbs'], goes: ['parmesan', 'oliveOil', 'lemon', 'breadcrumbs', 'pineNuts', 'cream'], contains: ['gluten'], also: ['spaghetti', 'penne', 'fusilli', 'tagliatelle', 'gnocchi'] },
  { id: 'bread', en: 'bread', de: 'Brot', parts: ['carbs'], goes: ['oliveOil', 'butter', 'feta', 'avocado'], contains: ['gluten'], also: ['sourdough', 'baguette', 'toast', 'pitta bread', 'Toastbrot', 'Sauerteigbrot', 'Fladenbrot', 'Vollkornbrot', 'Ciabatta'] },
  { id: 'couscous', en: 'couscous', de: 'Couscous', parts: ['carbs'], goes: ['lemon', 'feta', 'yoghurt', 'almonds', 'oliveOil'], contains: ['gluten'], also: ['bulgur'] },
  { id: 'polenta', en: 'polenta', de: 'Polenta', parts: ['carbs'], goes: ['parmesan', 'butter', 'tomato', 'sausage', 'spinach'], also: ['Maisgrieß'] },
  { id: 'noodles', en: 'rice noodles', de: 'Reisnudeln', parts: ['carbs'], goes: ['lime', 'sesameOil', 'peanuts', 'coconutMilk', 'carrot'], also: ['glass noodles', 'Glasnudeln'] },
  { id: 'quinoa', en: 'quinoa', de: 'Quinoa', parts: ['carbs'], goes: ['avocado', 'lemon', 'feta', 'sweetPotato', 'pumpkinSeeds', 'beetroot'] },

  // What carries the taste
  { id: 'oliveOil', en: 'olive oil', de: 'Olivenöl', parts: ['fat'], goes: ['lemon', 'vinegar'], also: ['extra virgin olive oil', 'Natives Olivenöl'] },
  { id: 'butter', en: 'butter', de: 'Butter', parts: ['fat'], goes: ['lemon', 'breadcrumbs'], contains: ['dairy'], also: ['ghee', 'Butterschmalz'] },
  { id: 'feta', en: 'feta', de: 'Feta', parts: ['fat', 'protein'], goes: ['lemon', 'oliveOil', 'walnuts'], contains: ['dairy'], also: ['goat’s cheese', 'goat\'s cheese', 'Schafskäse', 'Ziegenkäse', 'Hirtenkäse'] },
  { id: 'cream', en: 'cream', de: 'Sahne', parts: ['fat'], goes: ['lemon', 'mustard', 'whiteWine'], contains: ['dairy'], also: ['double cream', 'single cream', 'crème fraîche', 'sour cream', 'Schlagobers', 'Schlagsahne', 'Saure Sahne', 'Schmand', 'Kochsahne'] },
  { id: 'parmesan', en: 'parmesan', de: 'Parmesan', parts: ['fat'], goes: ['lemon', 'breadcrumbs', 'walnuts'], contains: ['dairy'], also: ['grana padano', 'pecorino', 'cheddar', 'Bergkäse', 'Gouda', 'Reibekäse', 'grated cheese'] },
  { id: 'yoghurt', en: 'yoghurt', de: 'Joghurt', parts: ['fat', 'acid'], goes: ['lemon', 'almonds', 'pumpkinSeeds'], contains: ['dairy'], also: ['yogurt', 'Greek yoghurt', 'natural yoghurt', 'Naturjoghurt', 'Griechischer Joghurt', 'Quark'] },
  { id: 'coconutMilk', en: 'coconut milk', de: 'Kokosmilch', parts: ['fat'], goes: ['lime', 'peanuts'], also: ['tinned coconut milk'] },
  { id: 'tahini', en: 'tahini', de: 'Tahin', parts: ['fat'], goes: ['lemon', 'pumpkinSeeds', 'sesame'], also: ['sesame paste', 'Sesammus', 'Tahini'] },
  { id: 'mozzarella', en: 'mozzarella', de: 'Mozzarella', parts: ['fat'], goes: ['pasta', 'bread', 'balsamic', 'pineNuts'], contains: ['dairy'], also: ['burrata'] },
  { id: 'avocado', en: 'avocado', de: 'Avocado', parts: ['fat'], goes: ['lime', 'egg', 'sesame', 'pumpkinSeeds'], also: ['avocados', 'Avocados'] },
  { id: 'sesameOil', en: 'sesame oil', de: 'Sesamöl', parts: ['fat'], goes: ['lime', 'sesame', 'broccoli', 'cabbage', 'carrot', 'mushroom'], also: ['toasted sesame oil'] },

  // What wakes it up
  { id: 'lemon', en: 'lemon', de: 'Zitrone', parts: ['acid'], goes: ['almonds', 'pineNuts', 'breadcrumbs'], also: ['lemons', 'Zitronen', 'lemon juice', 'Zitronensaft'] },
  { id: 'vinegar', en: 'vinegar', de: 'Essig', parts: ['acid'], goes: ['mustard', 'walnuts'], also: ['white wine vinegar', 'red wine vinegar', 'cider vinegar', 'Weißweinessig', 'Rotweinessig', 'Apfelessig'] },
  { id: 'lime', en: 'lime', de: 'Limette', parts: ['acid'], goes: ['peanuts', 'sesame'], also: ['limes', 'Limetten'] },
  { id: 'balsamic', en: 'balsamic vinegar', de: 'Balsamico', parts: ['acid'], goes: ['tomato', 'beetroot', 'onion', 'lentils', 'squash', 'walnuts'], also: ['balsamic', 'Aceto Balsamico'] },
  { id: 'mustard', en: 'mustard', de: 'Senf', parts: ['acid'], goes: ['celeriac', 'cabbage', 'egg', 'beetroot'], also: ['Dijon mustard', 'wholegrain mustard', 'Dijonsenf'] },
  { id: 'whiteWine', en: 'white wine', de: 'Weißwein', parts: ['acid'], goes: ['fennel', 'leek', 'chicken', 'salmon', 'prawns', 'rice'] },
  { id: 'orange', en: 'orange', de: 'Orange', parts: ['acid'], goes: ['almonds', 'feta', 'walnuts'], also: ['oranges', 'Orangen'] },
  { id: 'apple', en: 'apple', de: 'Apfel', parts: ['acid', 'crunch'], goes: ['walnuts', 'beetroot', 'sausage', 'onion'], also: ['apples', 'Äpfel'] },

  // Something with a bite
  { id: 'breadcrumbs', en: 'breadcrumbs', de: 'Semmelbrösel', parts: ['crunch'], goes: ['cabbage', 'egg'], contains: ['gluten'], also: ['panko', 'croutons', 'Brösel', 'Paniermehl', 'Croûtons'] },
  { id: 'walnuts', en: 'walnuts', de: 'Walnüsse', parts: ['crunch'], goes: ['squash', 'spinach', 'lentils'], contains: ['nuts'], also: ['walnut', 'pecans', 'hazelnuts', 'Haselnüsse', 'Pekannüsse', 'nuts', 'Nüsse'] },
  { id: 'sunflowerSeeds', en: 'sunflower seeds', de: 'Sonnenblumenkerne', parts: ['crunch'], goes: ['tomato', 'celeriac', 'beetroot', 'cabbage', 'potato', 'bread'] },
  { id: 'almonds', en: 'almonds', de: 'Mandeln', parts: ['crunch'], goes: ['pepper', 'chicken'], contains: ['nuts'], also: ['flaked almonds', 'Mandelblättchen', 'cashews', 'Cashewkerne'] },
  { id: 'pumpkinSeeds', en: 'pumpkin seeds', de: 'Kürbiskerne', parts: ['crunch'], goes: ['beetroot', 'potato', 'feta', 'spinach', 'celeriac'] },
  { id: 'sesame', en: 'sesame seeds', de: 'Sesam', parts: ['crunch'], goes: ['carrot', 'aubergine', 'spinach', 'cauliflower'], also: ['sesame'] },
  { id: 'pineNuts', en: 'pine nuts', de: 'Pinienkerne', parts: ['crunch'], goes: ['aubergine', 'tomato', 'cauliflower'], contains: ['nuts'] },
  { id: 'peanuts', en: 'peanuts', de: 'Erdnüsse', parts: ['crunch'], goes: ['cabbage', 'cucumber', 'chicken', 'broccoli'], contains: ['nuts'] },
  { id: 'cucumber', en: 'cucumber', de: 'Gurke', parts: ['crunch', 'vegetable'], goes: ['yoghurt', 'feta', 'salmon', 'lime', 'sesame', 'rice', 'lemon'], also: ['cucumbers', 'Salatgurke', 'Gurken'] },
];
