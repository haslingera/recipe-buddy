// What someone eats, as rules for the model. Server only.
import type { ChatRequest } from '../justCook/chat';

const diets: Record<ChatRequest['diet'], string | null> = {
  everything: null,
  pescetarian: 'They eat fish but no meat, nor anything made from it (stock, gelatine, lard).',
  vegetarian: 'They are vegetarian: no meat or fish, nor anything made from them (stock, gelatine, anchovies, fish sauce).',
  vegan: 'They are vegan: nothing from an animal, so no meat, fish, dairy, eggs or honey.',
};
const leftOut: Record<ChatRequest['without'][number], string> = {
  gluten: 'gluten (wheat, bread, pasta, couscous, ordinary soy sauce)',
  dairy: 'dairy (milk, butter, cream, cheese, yoghurt)',
  nuts: 'nuts and peanuts',
  eggs: 'eggs (mayonnaise too)',
  fish: 'fish and seafood',
  soy: 'soy (tofu, soy sauce, miso)',
};

export function eatingRules({ diet, without, dislikes }: Pick<ChatRequest, 'diet' | 'without' | 'dislikes'>): string[] {
  return [
    diets[diet],
    without.length ? `They never eat ${without.map((each) => leftOut[each]).join('; ')}.` : null,
    dislikes.length ? `They don't like what is in DISLIKES. Leave it out, unless they named it themselves.` : null,
  ].filter((rule) => rule !== null);
}
