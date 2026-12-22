// Made-up questions and ends for the Tidy up tags page (its `show` knob), as the model can't be asked in the atlas.
import type { TidyCard, TidyStage } from '@/lib/useTagTidy';
import type { AppLanguage } from '@/lib/translation';

type Made = Pick<TidyCard, 'question' | 'left'> & { titles: string[]; more?: number; toCount?: number; fresh?: boolean; leftOut?: number[]; first?: boolean };

const made: Record<AppLanguage, Record<string, Made>> = {
  en: {
    remove: {
      question: { kind: 'remove', tag: 'dinner', why: 'It fits most of what you cook, so it doesn’t help you find one.' },
      titles: ['Fish tacos', 'Lemon chicken', 'Chili sin carne'],
      more: 11,
      left: 4,
      first: true,
    },
    merge: { question: { kind: 'merge', from: 'veggie', to: 'vegetarian' }, titles: ['Shakshuka with feta'], toCount: 9, left: 3 },
    add: {
      question: { kind: 'add', tag: 'vegetarian', other: 'vegetarisch', why: 'There is no meat or fish in them.', recipes: [] },
      titles: ['Greek salad', 'Lentil soup', 'Pea soup with mint', 'Vegetable lasagne'],
      leftOut: [1],
      left: 2,
    },
    newTag: {
      question: { kind: 'add', tag: 'one pot', other: 'ein topf', why: 'These cook in a single pot from start to end.', recipes: [] },
      titles: ['Chili sin carne', 'Lentil soup', 'Minestrone', 'Pasta e fagioli'],
      fresh: true,
      left: 1,
    },
    last: { question: { kind: 'remove', tag: 'easy', why: 'It doesn’t say what the dish is.' }, titles: ['Cucumber salad', 'Pancakes', 'Tomato soup'], more: 8, left: 0 },
    long: {
      question: { kind: 'add', tag: 'for a long sunday afternoon with the whole family', other: '', why: 'They take their time and are enough for many people.', recipes: [] },
      titles: ['Grandma’s Sunday apple and cinnamon layer cake with brown butter glaze and toasted hazelnuts', 'Apple strudel', 'Cinnamon rolls', 'Lemon cake', 'Mushroom sauce with dumplings', 'Potato gratin', 'Schnitzel with potato salad', 'Stuffed peppers', 'Vegetable lasagne'],
      left: 2,
    },
  },
  de: {
    remove: {
      question: { kind: 'remove', tag: 'abendessen', why: 'Er passt auf fast alles, was du kochst. Beim Suchen hilft er dir nicht.' },
      titles: ['Fischtacos', 'Hähnchen mit Zitrone', 'Chili sin Carne'],
      more: 11,
      left: 4,
      first: true,
    },
    merge: { question: { kind: 'merge', from: 'veggie', to: 'vegetarisch' }, titles: ['Shakshuka mit Feta'], toCount: 9, left: 3 },
    add: {
      question: { kind: 'add', tag: 'vegetarisch', other: 'vegetarian', why: 'Es ist kein Fleisch und kein Fisch darin.', recipes: [] },
      titles: ['Griechischer Salat', 'Linsensuppe', 'Erbsensuppe mit Minze', 'Gemüselasagne'],
      leftOut: [1],
      left: 2,
    },
    newTag: {
      question: { kind: 'add', tag: 'ein topf', other: 'one pot', why: 'Diese Gerichte kochen von Anfang bis Ende in einem Topf.', recipes: [] },
      titles: ['Chili sin Carne', 'Linsensuppe', 'Minestrone', 'Pasta e fagioli'],
      fresh: true,
      left: 1,
    },
    last: { question: { kind: 'remove', tag: 'einfach', why: 'Er sagt nicht, was für ein Gericht es ist.' }, titles: ['Gurkensalat', 'Pfannkuchen', 'Tomatensuppe'], more: 8, left: 0 },
    long: {
      question: { kind: 'add', tag: 'für einen langen sonntagnachmittag mit der ganzen familie', other: '', why: 'Sie brauchen ihre Zeit und reichen für viele.', recipes: [] },
      titles: ['Omas Sonntagstorte mit Apfel und Zimt, brauner Butterglasur und gerösteten Haselnüssen', 'Apfelstrudel', 'Zimtschnecken', 'Zitronenkuchen', 'Pilzrahm mit Knödeln', 'Kartoffelgratin', 'Schnitzel mit Kartoffelsalat', 'Gefüllte Paprika', 'Gemüselasagne'],
      left: 2,
    },
  },
};

const stages = new Map<string, TidyStage>();

/** The stage a knob shows; the same object each time, so the ticks on its card hold. */
export function tidyStage(show: string, language: AppLanguage): TidyStage {
  const key = `${language}:${show}`;
  const stage = stages.get(key) ?? makeStage(show, language);
  stages.set(key, stage);
  return stage;
}

function makeStage(show: string, language: AppLanguage): TidyStage {
  if (show === 'done' || show === 'kept') return { name: 'done', changed: show === 'done' };
  if (show === 'undone' || show === 'nothing' || show === 'offline' || show === 'limit' || show === 'reading') return { name: show };
  const { question, titles, more = 0, toCount = 0, fresh = false, leftOut = [], left, first = false } = made[language][show] ?? made[language].remove;
  const recipes = [...titles, ...Array.from({ length: more }, () => '')].map((title, index) => ({ id: String(index), title }));
  return { name: 'asking', first, card: { question, recipes, toCount, fresh, leftOut: new Set(leftOut.map(String)), left } };
}
