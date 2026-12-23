// The directions a dish can take, from jars that keep for months. Which ones come first goes by what is in the dish.
import type { FoodContent } from '@/types/recipe';

export type FlavourKey = 'smoky' | 'mediterranean' | 'soy' | 'curried' | 'sharp' | 'plain';

export type Jar = { id: string; en: string; de: string; contains?: FoodContent[] };

export type Flavour = {
  key: FlavourKey;
  /** The first one makes the flavour: when it is left out for what the person eats, so is the flavour. */
  jars: Jar[];
  /** What it suits best (ids of `ingredients.ts`). */
  suits: string[];
};

/** Its name is a text: `justCook.flavours.<key>`. "As it is" (`plain`) is always the last one offered. */
export const flavours: Flavour[] = [
  {
    key: 'smoky',
    jars: [
      { id: 'smokedPaprika', en: 'smoked paprika', de: 'Räucherpaprika' },
      { id: 'cumin', en: 'cumin', de: 'Kreuzkümmel' },
      { id: 'chilliFlakes', en: 'chilli flakes', de: 'Chiliflocken' },
    ],
    suits: ['tomato', 'celeriac', 'pepper', 'aubergine', 'sweetPotato', 'cauliflower', 'chickpeas', 'blackBeans', 'whiteBeans', 'lentils', 'mince', 'chicken', 'halloumi', 'egg', 'potato', 'squash'],
  },
  {
    key: 'mediterranean',
    jars: [
      { id: 'oregano', en: 'dried oregano', de: 'getrockneter Oregano' },
      { id: 'capers', en: 'capers', de: 'Kapern' },
      { id: 'olives', en: 'olives', de: 'Oliven' },
    ],
    suits: ['tomato', 'courgette', 'aubergine', 'pepper', 'fennel', 'spinach', 'chard', 'whiteBeans', 'tuna', 'feta', 'mozzarella', 'pasta', 'couscous', 'salmon', 'prawns', 'greenBeans', 'lemon', 'oliveOil'],
  },
  {
    key: 'soy',
    jars: [
      { id: 'soySauce', en: 'soy sauce', de: 'Sojasoße', contains: ['soy', 'gluten'] },
      { id: 'groundGinger', en: 'ground ginger', de: 'gemahlener Ingwer' },
      { id: 'sesameOil', en: 'sesame oil', de: 'Sesamöl' },
    ],
    suits: ['broccoli', 'cabbage', 'mushroom', 'carrot', 'tofu', 'noodles', 'rice', 'peas', 'prawns', 'salmon', 'sesame', 'lime', 'celeriac', 'cucumber', 'peanuts'],
  },
  {
    key: 'curried',
    jars: [
      { id: 'curryPowder', en: 'curry powder', de: 'Currypulver' },
      { id: 'turmeric', en: 'turmeric', de: 'Kurkuma' },
      { id: 'coriander', en: 'ground coriander', de: 'gemahlener Koriander' },
    ],
    suits: ['cauliflower', 'squash', 'carrot', 'spinach', 'sweetPotato', 'lentils', 'chickpeas', 'chicken', 'rice', 'coconutMilk', 'yoghurt', 'peas', 'potato'],
  },
  {
    key: 'sharp',
    jars: [
      { id: 'mustardJar', en: 'mustard', de: 'Senf' },
      { id: 'thyme', en: 'dried thyme', de: 'getrockneter Thymian' },
      { id: 'honey', en: 'honey', de: 'Honig', contains: ['animal'] },
    ],
    suits: ['celeriac', 'beetroot', 'carrot', 'potato', 'leek', 'cabbage', 'kale', 'onion', 'sausage', 'chicken', 'apple', 'cream', 'butter', 'squash'],
  },
  {
    key: 'plain',
    jars: [
      { id: 'salt', en: 'salt', de: 'Salz' },
      { id: 'blackPepper', en: 'pepper', de: 'Pfeffer' },
      { id: 'cookingOil', en: 'olive oil', de: 'Olivenöl' },
    ],
    suits: [],
  },
];
