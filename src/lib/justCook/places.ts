// What Just cook suggests to answer its first questions with: a few places and moods, and things many have at home.
// Only suggestions, never a list to choose from: any place can be typed, and none is checked against these.
import type { FoodPreferences } from '../diet/diet';

type Words = { en: string; de: string };
/** `de` is how it is said ("Thailändisch"), `land` the place itself ("Thailand"). */
type Place = Words & { land: string };

const places: Place[] = [
  { en: 'Thai', de: 'Thailändisch', land: 'Thailand' },
  { en: 'Mexican', de: 'Mexikanisch', land: 'Mexiko' },
  { en: 'Georgian', de: 'Georgisch', land: 'Georgien' },
  { en: 'Lebanese', de: 'Libanesisch', land: 'Libanon' },
  { en: 'Indian', de: 'Indisch', land: 'Indien' },
  { en: 'Turkish', de: 'Türkisch', land: 'Türkei' },
  { en: 'Ethiopian', de: 'Äthiopisch', land: 'Äthiopien' },
  { en: 'Japanese', de: 'Japanisch', land: 'Japan' },
  { en: 'Greek', de: 'Griechisch', land: 'Griechenland' },
  { en: 'Vietnamese', de: 'Vietnamesisch', land: 'Vietnam' },
  { en: 'Moroccan', de: 'Marokkanisch', land: 'Marokko' },
  { en: 'Peruvian', de: 'Peruanisch', land: 'Peru' },
  { en: 'Korean', de: 'Koreanisch', land: 'Korea' },
  { en: 'Italian', de: 'Italienisch', land: 'Italien' },
  { en: 'Nigerian', de: 'Nigerianisch', land: 'Nigeria' },
  { en: 'Indonesian', de: 'Indonesisch', land: 'Indonesien' },
  { en: 'Spanish', de: 'Spanisch', land: 'Spanien' },
  { en: 'Persian', de: 'Persisch', land: 'Persien' },
  { en: 'Jamaican', de: 'Jamaikanisch', land: 'Jamaika' },
  { en: 'Polish', de: 'Polnisch', land: 'Polen' },
  { en: 'Chinese', de: 'Chinesisch', land: 'China' },
];
const moods: Words[] = [
  { en: 'Something fiery', de: 'Was Feuriges' },
  { en: 'Something tropical', de: 'Was Tropisches' },
  { en: 'Something cosy', de: 'Was Gemütliches' },
  { en: 'Something fresh', de: 'Was Frisches' },
];
/** `not`: who it isn't for. */
const stocks: { en: string[]; de: string[]; not?: (eats: FoodPreferences) => boolean }[] = [
  { en: ['eggs', 'potatoes'], de: ['Eier', 'Kartoffeln'], not: ({ diet, without }) => diet === 'vegan' || without.includes('eggs') },
  { en: ['carrots', 'lentils'], de: ['Karotten', 'Linsen'] },
  { en: ['tomatoes', 'rice'], de: ['Tomaten', 'Reis'] },
  { en: ['chickpeas', 'onions'], de: ['Kichererbsen', 'Zwiebeln'] },
];

/** A tap on one of these is answered at once. `place` and `have` are what it says, `named` how the reply names the place. */
export type QuickAnswer = { key: string; label: string; place?: string; named?: string; have?: string[] };

const from = <T,>(list: T[], seed: number, count: number, step = 1): T[] => Array.from({ length: count }, (_, index) => list[(seed * count + index * step) % list.length]);

function placeAnswer(place: Place, language: 'de' | 'en', something: boolean): QuickAnswer {
  const label = !something ? place[language] : language === 'de' ? `Was ${place.de}es` : `Something ${place.en}`;
  return { key: `place-${place.en}`, label, place: place[language], named: language === 'de' ? place.land : place.en };
}

/** Three places and a mood, others in the next conversation. */
export function placeAnswers(seed: number, language: 'de' | 'en'): QuickAnswer[] {
  const mood = moods[seed % moods.length];
  return [...from(places, seed, 3).map((place) => placeAnswer(place, language, false)), { key: 'mood', label: mood[language], place: mood[language] }];
}

/** One place, for the very first question, as something one feels like. */
export const firstPlace = (seed: number, language: 'de' | 'en') => placeAnswer(places[(seed * 3) % places.length], language, true);

/** What might be at home, for someone who eats this way. */
export function stockAnswers(count: number, language: 'de' | 'en', eats: FoodPreferences): QuickAnswer[] {
  const disliked = eats.dislikes.map((each) => each.toLocaleLowerCase());
  return stocks
    .filter((stock) => !stock.not?.(eats) && ![...stock.en, ...stock.de].some((each) => disliked.some((dislike) => each.toLocaleLowerCase().includes(dislike) || dislike.includes(each.toLocaleLowerCase()))))
    .slice(0, count)
    .map((stock) => {
      const [one, two] = stock[language];
      const label = language === 'de' ? `${one} und ${two}` : `${one[0].toUpperCase()}${one.slice(1)} and ${two}`;
      return { key: `stock-${stock.en[0]}`, label, have: stock[language] };
    });
}
