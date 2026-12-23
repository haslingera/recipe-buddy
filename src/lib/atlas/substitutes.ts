// Made-up answers about the full recipe's coconut milk and butter beans, for the recipe page's `swap` knob: the screen
// atlas shows the sheet and a swapped ingredient without asking the model.
import type { Language } from '@/i18n';

import { swapOut, swapWith, type SubstituteAnswer, type Swap } from '../substitutes';
import type { SubstituteState } from '../useSubstitutes';

const coconut = { index: 5, name: { en: 'coconut milk', de: 'Kokosmilch' } };
const beans = { index: 4 };

const inStep = (words: string, use?: string, advice?: string) => [{ step: 1, words, ...(use ? { use } : {}), ...(advice ? { advice } : {}) }];

const coconutAnswer: Record<Language, SubstituteAnswer> = {
  en: {
    does: 'It makes the sauce **creamy** and **a little sweet**, and keeps the spices **mild**. Without it, the curry is thin and tastes hotter.',
    place: 'the UK',
    substitutes: [
      { lines: ['100 g creamed coconut'], water: '300 ml hot water', note: 'Nearly the same: creamy, sweet and mild.', changes: inStep('coconut milk', 'creamed coconut') },
      { lines: ['250 ml double cream', '150 ml stock'], note: 'Creamy and mild, but not sweet. A pinch of sugar helps.', changes: inStep('coconut milk', 'stock', 'Stir in the cream for the last five minutes.') },
      { lines: ['200 g Greek yoghurt', '200 ml stock'], note: 'Creamy and mild, but sour instead of sweet.', changes: inStep('coconut milk', 'stock', 'Stir in the yoghurt off the heat, or it curdles.') },
      { lines: ['250 ml oat cream', '150 ml stock'], note: 'Mild and a little sweet, not quite as creamy.', changes: inStep('coconut milk', 'oat cream and stock') },
      { lines: ['3 tbsp cashew butter'], water: '350 ml water', note: 'Creamy and mild, with a nutty taste.', changes: inStep('coconut milk', 'cashew butter and water') },
    ],
    without: {
      needed: false,
      note: 'Use {350 ml} water and mash a third of the beans into it: that makes it creamy. A pinch of sugar softens the heat.',
      changes: inStep('coconut milk', 'water', 'Use {350 ml} water and mash a third of the beans into it: that makes it creamy. A pinch of sugar softens the heat.'),
    },
  },
  de: {
    does: 'Sie macht die Sauce **cremig** und **leicht süß** und hält die Gewürze **mild**. Ohne sie wird das Curry dünn und schmeckt schärfer.',
    place: 'Österreich',
    substitutes: [
      { lines: ['250 ml Schlagobers', '150 ml Suppe'], note: 'Cremig und mild, aber nicht süß. Eine Prise Zucker hilft.', changes: inStep('Kokosmilch', 'Suppe', 'Das Obers erst in den letzten fünf Minuten einrühren.') },
      { lines: ['200 g Sauerrahm', '200 ml Suppe'], note: 'Cremig und mild, aber säuerlich statt süß.', changes: inStep('Kokosmilch', 'Suppe', 'Den Sauerrahm erst zum Schluss abseits der Hitze einrühren.') },
      { lines: ['400 ml Kaffeeobers'], note: 'Mild und leicht süß, aber weniger cremig.', changes: inStep('Kokosmilch', 'Kaffeeobers') },
      { lines: ['250 ml Hafercreme', '150 ml Suppe'], note: 'Mild und leicht süß, nicht ganz so cremig.', changes: inStep('Kokosmilch', 'Hafercreme und Suppe') },
      { lines: ['3 EL Cashewmus'], water: '350 ml Wasser', note: 'Cremig und mild, schmeckt etwas nussig.', changes: inStep('Kokosmilch', 'Cashewmus und Wasser') },
    ],
    without: {
      needed: false,
      note: 'Nimm {350 ml} Wasser und zerdrücke ein Drittel der Bohnen darin, das macht die Sauce cremig. Eine Prise Zucker nimmt die Schärfe.',
      changes: inStep('Kokosmilch', 'Wasser', 'Nimm {350 ml} Wasser und zerdrücke ein Drittel der Bohnen darin, das macht die Sauce cremig. Eine Prise Zucker nimmt die Schärfe.'),
    },
  },
};

const beansAnswer: Record<Language, SubstituteAnswer> = {
  en: {
    does: 'They make the curry **filling**, and their soft insides **thicken** the sauce. Without them, there’s only sauce, and it stays thin.',
    place: 'the UK',
    substitutes: [
      { lines: ['2 cans cannellini beans'], note: 'Filling and thickening, only smaller.', changes: inStep('butter beans', 'cannellini beans') },
      { lines: ['2 cans chickpeas'], note: 'Filling, but firmer, so they thicken less.', changes: inStep('butter beans', 'chickpeas') },
      { lines: ['300 g potatoes, in small cubes'], note: 'Filling and thickening, but they need 20 minutes.', changes: inStep('butter beans', 'potatoes') },
    ],
    without: { needed: true, note: 'The beans are the dish, so there’s no good way around them. Better cook this another day.', changes: [] },
  },
  de: {
    does: 'Sie machen das Curry **sättigend**, und ihr weiches Inneres macht die Sauce **sämig**. Ohne sie bleibt nur eine dünne Sauce.',
    place: 'Österreich',
    substitutes: [
      { lines: ['2 Dosen weiße Bohnen'], note: 'Sättigend und sämig, nur kleiner.', changes: inStep('Bohnen', 'weiße Bohnen') },
      { lines: ['2 Dosen Kichererbsen'], note: 'Sättigend, aber fester, die Sauce wird weniger sämig.', changes: inStep('Bohnen', 'Kichererbsen') },
      { lines: ['300 g Erdäpfel, klein gewürfelt'], note: 'Sättigend und sämig, brauchen aber 20 Minuten.', changes: inStep('Bohnen', 'Erdäpfel') },
    ],
    without: { needed: true, note: 'Die Bohnen sind das Gericht, ohne sie geht es nicht gut. Koch es lieber an einem anderen Tag.', changes: [] },
  },
};

/** Long texts, and only two good ones. */
const longAnswer: Record<Language, SubstituteAnswer> = {
  en: {
    ...coconutAnswer.en,
    does: 'It makes the sauce **smooth, thick and creamy**, brings **a gentle sweetness** that rounds off the curry powder, and keeps the spices **mild enough for everyone at the table**. Without it, the curry is thin, tastes noticeably hotter and never quite comes together.',
    substitutes: [
      { lines: ['4 tbsp sour cream', '1 tbsp lemon juice', '1 handful toasted almonds'], note: 'Cooling, fresh and crunchy, only a little richer. Toast the almonds in a dry pan until they smell nutty.', changes: inStep('coconut milk', 'sour cream', 'Stir it in off the heat and scatter the almonds over just before serving.') },
      { lines: ['1 pinch saffron'], note: 'Warm and floral, but neither creamy nor sweet.', changes: [] },
    ],
  },
  de: {
    ...coconutAnswer.de,
    does: 'Sie macht die Sauce **glatt, dick und cremig**, bringt **eine sanfte Süße**, die das Currypulver abrundet, und hält die Gewürze **mild genug für alle am Tisch**. Ohne sie wird das Curry dünn, schmeckt deutlich schärfer und verbindet sich nicht richtig.',
    substitutes: [
      { lines: ['4 EL Sauerrahm', '1 EL Zitronensaft', '1 Handvoll geröstete Mandelblättchen'], note: 'Kühl, frisch und knusprig, nur etwas gehaltvoller. Röste die Mandeln ohne Fett, bis sie duften.', changes: inStep('Kokosmilch', 'Sauerrahm', 'Erst abseits der Hitze einrühren und die Mandeln kurz vor dem Servieren darüberstreuen.') },
      { lines: ['1 Prise Safran'], note: 'Warm und blumig, aber weder cremig noch süß.', changes: [] },
    ],
  },
};

type Scene = {
  picking?: boolean;
  asked?: number;
  swaps?: Record<number, Swap>;
  made?: { state: SubstituteState; choice?: number | 'none' };
};

/** What the `swap` knob shows, or null while it is real. */
export function swapScene(value: string | undefined, language: Language): Scene | null {
  const answer = coconutAnswer[language];
  const name = coconut.name[language];
  const cream = answer.substitutes.findIndex((each) => each.lines.length > 1);
  const swapped = { [coconut.index]: swapWith(name, answer.substitutes[cream]) };
  const sheet = (state: SubstituteState, choice?: number | 'none'): Scene => ({ picking: true, asked: coconut.index, made: { state, choice } });
  switch (value) {
    case 'picking':
      return { picking: true };
    case 'loading':
      return sheet('loading');
    case 'answer':
      return sheet({ answer });
    case 'chosen':
      return sheet({ answer }, cream);
    case 'long':
      return sheet({ answer: longAnswer[language] }, 0);
    case 'noneOfThese':
      return sheet({ answer }, 'none');
    case 'needed':
      return { picking: true, asked: beans.index, made: { state: { answer: beansAnswer[language] }, choice: 'none' } };
    case 'again':
      return { ...sheet({ answer }), swaps: swapped };
    case 'offline':
    case 'limit':
    case 'failed':
      return sheet({ problem: value });
    case 'swapped':
      return { swaps: swapped };
    case 'swappedOut':
      return { swaps: { [coconut.index]: swapOut(name, answer.without) } };
    default:
      return null;
  }
}
