// The answers suggested over the line in Just cook, and what a tap on one means. The first two questions are answered
// without asking the server: the reply is ready.
import type { FoodPreferences, Translate } from '../diet/diet';

import type { Chat, Known, Stage } from './chat';
import { firstPlace, placeAnswers, stockAnswers, type QuickAnswer } from './places';
import type { ChatProblem } from './useChat';

export type Suggested = {
  key: string;
  label: string;
  /** What it says, understood at once. */
  known?: Partial<Known>;
  /** How the reply takes up a place ("Thai it is. "). */
  taken?: string;
  /** Asks for the ideas, whatever is still open. */
  ideasNow?: boolean;
};

/** What stands for "Surprise me" as a place. */
const surprise = 'surprise';

export function suggestedAnswers(chat: Chat, problem: ChatProblem | null, eats: FoodPreferences, language: 'de' | 'en', t: Translate): Suggested[] {
  const own = (name: 'surprise' | 'shopping' | 'homeOnly' | 'choose' | 'good' | 'ideas' | 'milder' | 'quicker' | 'others' | 'again', rest: Partial<Suggested> = {}): Suggested => ({ key: name, label: t(`justCook.chat.answers.${name}`), ...rest });
  const ofModel = (some: string[], rest: Partial<Suggested> = {}): Suggested[] => some.map((label) => ({ key: `say-${label}`, label, ...rest }));
  if (problem) return problem === 'limit' ? [] : [own('again')];

  const { stage, answers, talked, seed, known } = chat;
  const skip = own('ideas', { ideasNow: true });
  const surpriseMe = own('surprise', { known: { place: surprise }, taken: t('justCook.chat.surprised') });
  const quick = ({ key, label, place, named, have }: QuickAnswer): Suggested => ({
    key,
    label,
    known: { ...(place ? { place } : {}), ...(have ? { have } : {}) },
    taken: named ? t('justCook.chat.place', { place: named }) : place ? t('justCook.chat.mood') : undefined,
  });
  const some = ((): Suggested[] => {
    switch (stage) {
      case 'home':
        return known.place ? stockAnswers(3, language, eats).map(quick) : [...stockAnswers(1, language, eats).map(quick), quick(firstPlace(seed, language)), surpriseMe];
      case 'where':
        return [...placeAnswers(seed, language).map(quick), surpriseMe];
      case 'shop':
        return [own('shopping', { known: { shopping: true } }), own('homeOnly', { known: { shopping: false } })];
      case 'meal':
        return [...ofModel(answers), own('choose'), skip];
      case 'interesting':
        return [own('good'), ...ofModel(answers), skip];
      case 'taste':
        // A group chosen: the ideas come next
        return [...ofModel(answers, { ideasNow: !talked }), skip];
      default:
        return talked && answers.length ? ofModel(answers) : [own('milder', { ideasNow: true }), own('quicker', { ideasNow: true }), own('others', { ideasNow: true })];
    }
  })();
  // The model may suggest one the app has anyway
  const there = new Set<string>();
  return some.filter(({ label }) => {
    const words = label.toLocaleLowerCase();
    return there.has(words) ? false : there.add(words);
  });
}

/** The reply to a tap on the first questions, or null when it is the model's turn. */
export function readyReply({ have, place, shopping }: Known, taken: string | undefined, t: Translate): { say: string; next: Stage } | null {
  const before = taken ?? '';
  if (!have.length) return { say: t('justCook.chat.home', { place: before }), next: 'home' };
  if (place === null) return { say: t('justCook.chat.where'), next: 'where' };
  if (shopping === null) return { say: t('justCook.chat.shop', { place: before }), next: 'shop' };
  return null;
}
