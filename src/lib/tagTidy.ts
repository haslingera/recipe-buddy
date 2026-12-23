// Tidying up tags (/tidy-tags): what the app asks the server, the questions that come back, and what a "yes" writes on
// each recipe. The questions are made once, for the recipes as they were read; each is looked at again when it is its
// turn, so an answer before it (or a sync) that settled it leaves it out. Pure, so it is tested with `npm test`.
import { cleanTag, changeTag, type TagChange } from './tags';
import { appLanguages, cardStamp, isForeign, shownIn, validCard, type AppLanguage } from './translation';

import type { Recipe, RecipeTranslations } from '@/types/recipe';

/** Questions in one round: more are found the next time. */
export const maxQuestions = 10;
/** Fewer recipes than this need no tidying. */
export const minRecipes = 5;
/** A tag nobody uses yet is only suggested if this many recipes share it. */
export const minForNewTag = 3;
/** Recipes read in one round, the newest first, and what of each is sent. */
export const maxTidyRecipes = 400;
export const maxTidyIngredients = 20;
/** The longest a tag gets, and how many a request may bring. */
export const maxTagLength = 60;

/** What the model reads of a recipe, in the app's language: nothing the person wrote about it. */
export type TidyRecipe = { title: string; tags: string[]; ingredients: string[] };

/** What the server sends back, the recipes by their place in the request. `why` is one sentence in the app's language. */
export type TidyAnswer =
  | { kind: 'remove'; tag: string; why: string }
  | { kind: 'merge'; from: string; to: string }
  | { kind: 'add'; tag: string; other: string; why: string; recipes: number[] };

/** A question, the recipes by their ids. `other` is the tag in the app's other language, for recipes written in it. */
export type TidyQuestion =
  | { kind: 'remove'; tag: string; why: string }
  | { kind: 'merge'; from: string; to: string }
  | { kind: 'add'; tag: string; other: string; why: string; recipes: string[] };

/**
 * The recipes to read, the newest first: those in the app's language, or translated into it. One still waiting for its
 * translation is left out, as its tags are in the other language and would look like doubles.
 */
export function tidyRecipes(recipes: Recipe[], language: AppLanguage): Recipe[] {
  return recipes
    .filter((recipe) => recipe.language === null || !isForeign(recipe, language) || validCard(recipe, language))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, maxTidyRecipes);
}

/** What is sent of a recipe. */
export function tidyRecipe(recipe: Recipe, language: AppLanguage): TidyRecipe {
  const shown = shownIn(recipe, language);
  return {
    title: shown.title.slice(0, 200),
    tags: shown.tags.filter((tag) => tag.length <= maxTagLength).slice(0, 30),
    ingredients: shown.ingredients.slice(0, maxTidyIngredients).map((item) => item.name.slice(0, 80)),
  };
}

/** What a question is remembered by once it was answered with no, so it isn't asked again. */
export function questionKeys(question: TidyQuestion): string[] {
  if (question.kind === 'remove') return [`remove:${question.tag}`];
  if (question.kind === 'merge') return [`merge:${[question.from, question.to].sort().join('|')}`];
  return question.recipes.map((id) => `add:${question.tag}:${id}`);
}

/**
 * The round's questions from the server's answer: what the person said no to before left out, the ones that change the
 * most first, at most `maxQuestions`. `asked` are the recipes as they were sent, in the same order.
 */
export function questionsFor(answers: TidyAnswer[], asked: Recipe[], language: AppLanguage, declined: ReadonlySet<string>): TidyQuestion[] {
  const known = new Set(asked.flatMap((recipe) => shownIn(recipe, language).tags));
  return answers
    .flatMap((answer): TidyQuestion[] => {
      if (answer.kind !== 'add') return questionKeys(answer).some((key) => declined.has(key)) ? [] : [answer];
      const recipes = answer.recipes.flatMap((place) => (asked[place] && !declined.has(`add:${answer.tag}:${asked[place].id}`) ? [asked[place].id] : []));
      return recipes.length >= (known.has(answer.tag) ? 1 : minForNewTag) ? [{ ...answer, recipes }] : [];
    })
    .map((question) => ({ question, reach: openRecipes(question, asked, language).length }))
    .filter(({ reach }) => reach > 0)
    .sort((a, b) => b.reach - a.reach)
    .slice(0, maxQuestions)
    .map(({ question }) => question);
}

/** The recipes a "yes" would change as they are now, none if the question is settled already. */
export function openRecipes(question: TidyQuestion, recipes: Recipe[], language: AppLanguage): Recipe[] {
  const has = (recipe: Recipe, tag: string) => shownIn(recipe, language).tags.includes(tag);
  if (question.kind === 'remove') return recipes.filter((recipe) => has(recipe, question.tag));
  if (question.kind === 'merge') {
    // Without the tag they would become there is nothing to join
    return recipes.some((recipe) => has(recipe, question.to)) ? recipes.filter((recipe) => has(recipe, question.from)) : [];
  }
  const ids = new Set(question.recipes);
  return recipes.filter((recipe) => ids.has(recipe.id) && !has(recipe, question.tag));
}

/** What a "yes" writes. `leftOut` are the recipes whose tick was taken away. */
export function tidyChanges(question: TidyQuestion, recipes: Recipe[], language: AppLanguage, leftOut: ReadonlySet<string> = new Set()): TagChange[] {
  if (question.kind === 'remove') return changeTag(recipes, language, question.tag, null);
  if (question.kind === 'merge') return changeTag(recipes, language, question.from, question.to, usedFor(recipes, language, question.to, otherThan(language)));
  const open = openRecipes(question, recipes, language).filter((recipe) => !leftOut.has(recipe.id));
  return addTag(open, recipes, language, question.tag, question.other);
}

/** The recipes as they are once the changes are written. */
export function withChanges(recipes: Recipe[], changes: TagChange[]): Recipe[] {
  const byId = new Map(changes.map((change) => [change.id, change]));
  return recipes.map((recipe) => {
    const change = byId.get(recipe.id);
    return change ? { ...recipe, tags: change.tags, translations: change.translations } : recipe;
  });
}

/**
 * Puts a tag on recipes, in the language each is written in and on its translated cards, which are stamped anew so they
 * stay in use. `other` is the tag in the app's other language; one that `all` the recipes already use for it wins, so a
 * tag keeps one name in each language.
 */
export function addTag(recipes: Recipe[], all: Recipe[], language: AppLanguage, tag: string, other: string): TagChange[] {
  const otherLanguage = otherThan(language);
  const words: Record<AppLanguage, string> = { [language]: tag, [otherLanguage]: usedFor(all, language, tag, otherLanguage) ?? (cleanTag(other) || tag) } as Record<AppLanguage, string>;
  return recipes.flatMap((recipe) => {
    const own = recipe.language === otherLanguage ? words[otherLanguage] : words[language];
    if (recipe.tags.includes(own)) return [];
    const tags = [...recipe.tags, own];
    const translations: RecipeTranslations = { ...recipe.translations };
    for (const each of appLanguages) {
      const card = validCard(recipe, each);
      // A card's tags stand in the same places as the recipe's own
      if (!card || card.tags.length !== recipe.tags.length) continue;
      translations[each] = { ...translations[each], card: { ...card, tags: [...card.tags, words[each]], stamp: cardStamp({ ...recipe, tags }) } };
    }
    return [{ id: recipe.id, basedOn: recipe.updatedAt, tags, translations }];
  });
}

function otherThan(language: AppLanguage): AppLanguage {
  return appLanguages.find((each) => each !== language)!;
}

/** What a tag shown in `language` is called on a recipe in the other language, if one has it. */
function usedFor(recipes: Recipe[], language: AppLanguage, tag: string, other: AppLanguage): string | null {
  for (const recipe of recipes) {
    if (recipe.language !== language && recipe.language !== other) continue;
    const shown = recipe.language === language ? recipe.tags : validCard(recipe, language)?.tags;
    const translated = recipe.language === other ? recipe.tags : validCard(recipe, other)?.tags;
    const place = shown?.indexOf(tag) ?? -1;
    if (place >= 0 && translated?.length === shown?.length && translated?.[place]) return translated[place];
  }
  return null;
}
