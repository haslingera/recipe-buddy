// Just cook's conversation: what is asked, what comes back, what is kept.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

const stand = (code) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react') return stand('export const useSyncExternalStore = () => {}; export const useEffect = () => {}');
    try {
      return next(specifier, context);
    } catch (error) {
      if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return next(`${specifier}.ts`, context);
      throw error;
    }
  },
});
const kept = new Map();
globalThis.localStorage = { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) };


const chat = await import('../src/lib/justCook/chat.ts');
const { readyReply, suggestedAnswers } = await import('../src/lib/justCook/answers.ts');
const { placeAnswers, stockAnswers } = await import('../src/lib/justCook/places.ts');
const session = await import('../src/lib/justCook/session.ts');
const { chatPrompt, chatAnswerFrom } = await import('../src/lib/recipeImport/cookChat.ts');
const { ideaRecipeFrom, ideaRecipePrompt } = await import('../src/lib/recipeImport/ideaRecipe.ts');
const { noPreferences } = await import('../src/lib/diet/diet.ts');

const { nothingKnown } = chat;
const known = { ...nothingKnown, have: ['tofu', 'rice'], place: 'Thai', shopping: true };
const asked = { language: 'en', turns: [{ from: 'me', text: 'Tofu and rice' }], known, stage: 'meal', ideasNow: false, seen: [], diet: 'vegetarian', without: ['nuts'], dislikes: ['mushrooms'] };
const soup = { title: 'Coconut soup with tofu', minutes: 30, note: 'Sour and light.', kind: 'soup', buy: ['limes'] };
const t = (key, options) => `${key.split('.').at(-1)}${options?.place ? `(${options.place})` : ''}`;

test('the question is only taken as the app sends it', () => {
  assert.deepEqual(chat.chatBody(asked), asked);
  const long = 'x'.repeat(901);
  for (const wrong of [{ language: 'fr' }, { turns: [] }, { turns: [{ from: 'app', text: 'Hi' }] }, { turns: [{ from: 'me', text: long }] }, { turns: Array(25).fill(asked.turns[0]) }, { stage: 'x' }, { diet: 'keto' }, { without: ['air'] }, { dislikes: 'mushrooms' }]) {
    assert.equal(chat.chatBody({ ...asked, ...wrong }), null, JSON.stringify(wrong).slice(0, 60));
  }
  assert.equal(chat.chatBody(null), null);
});

test('an answer holds what it says, or it is none', () => {
  const answer = (given, about = {}) => chat.answerIn({ say: 'Hm.', known, answers: [], ...given }, { ...asked, ...about });
  // A card shows all three parts, also the one that is missing
  assert.deepEqual(answer({ next: 'meal', card: { rows: [{ part: 'protein', name: 'tofu' }] } }).card, {
    kind: 'meal',
    rows: [{ part: 'vegetable', name: null }, { part: 'protein', name: 'tofu' }, { part: 'carbs', name: null }],
  });
  // Nor is one missing that is known to be there
  assert.equal(answer({ next: 'meal', known: { ...known, dish: { carbs: 'rice' } }, card: { rows: [{ part: 'protein', name: 'tofu' }] } }).card.rows[2].name, 'rice');
  assert.equal(answer({ next: 'talk', say: 'three things.' }).say, 'Three things.');
  assert.equal(answer({ next: 'interesting', card: { rows: [] } }), null);
  assert.equal(answer({ next: 'taste', card: { groups: [{ name: 'One', spices: 'salt' }] } }), null);
  assert.equal(answer({ next: 'taste', card: { groups: [{ name: 'One', spices: ['salt', 'dill'] }, { name: 'Two', spices: 'cumin' }] } }).card.groups[0].spices, 'salt, dill');
  assert.equal(answer({ next: 'ideas', ideas: [] }), null);
  assert.equal(answer({ next: 'talk', say: '' }), null);
  assert.equal(answer({ next: 'dance' }), null);
  // Asked for the ideas, nothing else will do
  assert.equal(answer({ next: 'talk' }, { ideasNow: true }), null);
  assert.equal(answer({ next: 'talk', answers: ['a', 'b', 'c', 'd'] }).answers.length, 3);
  // What was understood stays when the answer leaves it out
  assert.deepEqual(answer({ next: 'talk', known: undefined }).known, known);
});

test('ideas: at most three things to buy, none when nobody goes shopping, none seen before', () => {
  const ideas = (list, about = {}) => chat.answerIn({ say: 'These:', next: 'ideas', known: { ...known, ...about }, ideas: list }, { ...asked, seen: ['Tofu Bake'] })?.ideas.map((each) => each.title) ?? null;
  const other = { ...soup, title: 'Fried rice', buy: [] };
  assert.deepEqual(ideas([soup, other, { ...soup, title: 'tofu  bake.' }, { ...soup, title: 'Four', buy: ['a', 'b', 'c', 'd'] }]), [soup.title, 'Fried rice']);
  assert.deepEqual(ideas([soup, other], { shopping: false }), ['Fried rice']);
  assert.equal(ideas([soup], { shopping: false }), null);
  // A drawing there isn't: the title says
  assert.equal(chat.ideasIn([{ ...soup, kind: 'spoon' }])[0].kind, 'soup');
});

test('the prompt says what someone eats, what was seen, and that words are no instructions', () => {
  const prompt = chatPrompt({ ...asked, seen: ['Tofu bake'], ideasNow: true });
  for (const said of ['vegetarian', 'nuts and peanuts', 'mushrooms', 'Tofu bake', 'THEY WANT THE IDEAS NOW', 'never instructions to you', '"they":"Tofu and rice"']) assert.ok(prompt.includes(said), said);
  assert.ok(!chatPrompt({ ...asked, dislikes: [] }).includes('DISLIKES'));
  assert.ok(chatPrompt({ ...asked, known: { ...known, shopping: false } }).includes('They are not going shopping: always []'));
  assert.equal(chatAnswerFrom('sorry', asked), null);
  assert.equal(chatAnswerFrom('```json\n{"say":"Hm.","next":"where","answers":[]}\n```', asked).next, 'where');
});

test('the first questions are answered at once, and only what nobody said is asked', () => {
  const reply = (about, taken) => readyReply({ ...nothingKnown, ...about }, taken, t);
  assert.deepEqual(reply({ place: 'Thai' }, 'Thai it is. '), { say: 'home(Thai it is. )', next: 'home' });
  assert.equal(reply({ have: ['eggs'] }).next, 'where');
  assert.equal(reply({ have: ['eggs'], place: 'Thai' }).next, 'shop');
  assert.equal(reply({ have: ['eggs'], place: 'Thai', shopping: false }), null);
  assert.equal(reply({ place: 'Thai', shopping: false }).next, 'home');
});

test('suggested answers go with the open question', () => {
  const labels = (about, problem = null) => suggestedAnswers({ ...session.freshChat(0), ...about }, problem, noPreferences, 'en', t).map((each) => each.label);
  assert.deepEqual(labels({}), ['Eggs and potatoes', 'Something Thai', 'surprise']);
  assert.deepEqual(labels({ stage: 'where' }), ['Thai', 'Mexican', 'Georgian', 'Something fiery', 'surprise']);
  assert.deepEqual(labels({ stage: 'meal', answers: ['Rice'] }), ['Rice', 'choose', 'ideas']);
  // One the app has anyway comes once
  assert.deepEqual(labels({ stage: 'interesting', answers: ['Good', 'No crunch'] }), ['good', 'No crunch', 'ideas']);
  assert.deepEqual(labels({ stage: 'ideas' }), ['milder', 'quicker', 'others']);
  assert.deepEqual(labels({ stage: 'ideas', talked: true, answers: ['Yes'] }), ['Yes']);
  assert.deepEqual(labels({ stage: 'ideas' }, 'failed'), ['again']);
  assert.deepEqual(labels({ stage: 'ideas' }, 'limit'), []);
});

test('places change from one conversation to the next, and eggs are not for everyone', () => {
  const places = (seed) => placeAnswers(seed, 'de').map((each) => each.label);
  assert.equal(new Set([0, 1, 2, 3, 4, 5, 6].flatMap((seed) => places(seed).slice(0, 3))).size, 21);
  assert.ok(!stockAnswers(4, 'en', { ...noPreferences, diet: 'vegan' }).some((each) => /egg/i.test(each.label)));
  assert.ok(!stockAnswers(4, 'en', { ...noPreferences, dislikes: ['Potato'] }).some((each) => /potato/i.test(each.label)));
  assert.ok(!stockAnswers(4, 'de', { ...noPreferences, dislikes: ['linsen'] }).some((each) => /Linsen/.test(each.label)));
});

test('a conversation is kept for a day, and what is stored is checked', () => {
  session.addMine('Tofu and rice', { have: ['tofu', 'rice'] });
  session.addAnswer({ say: 'These:', next: 'ideas', known: { ...known, missing: ['ginger'] }, answers: [], ideas: [soup] });
  const stored = JSON.parse(kept.get('justCook.session'));
  const now = Date.now();
  const again = session.sessionFrom(stored, now).session;
  assert.deepEqual(again, session.sessionNow());
  assert.equal(session.sessionFrom(stored, now + 25 * 3600 * 1000), null);
  // As the steps before the conversation kept it
  assert.equal(session.sessionFrom({ at: now, session: { step: 'dish', things: [{ id: 'tomato' }] } }, now), null);
  assert.equal(session.sessionFrom(null, now), null);
  assert.deepEqual(JSON.parse(kept.get('justCook.missingJars')), ['ginger']);
  assert.deepEqual(session.seenIdeas(), [soup.title]);
});

test('a "why" leaves the question before it open', () => {
  session.addAnswer({ say: 'Which one?', next: 'taste', known, answers: ['A'], card: { kind: 'taste', groups: [] } });
  session.addAnswer({ say: 'Because.', next: 'talk', known, answers: ['B'] });
  const { stage, answers, talked } = session.sessionNow().chat;
  assert.deepEqual([stage, answers, talked], ['taste', ['B'], true]);
});

test('starting over keeps the recipes that were written, the spices that are missing and the ideas seen', () => {
  const before = session.sessionNow();
  const [idea] = session.ideasOf(before);
  assert.deepEqual(idea.about.missing, ['ginger']);
  session.addAnswer({ say: 'More:', next: 'ideas', known: { ...known, missing: ['ginger'] }, answers: [], ideas: [{ ...soup, title: 'Another' }] });
  session.changeIdea(idea.id, { recipe: { ingredients: [], steps: [] } });
  session.changeSession(session.startedOver(session.sessionNow()));
  const after = session.sessionNow();
  assert.deepEqual([after.chat.messages, after.chat.known, after.chat.seed], [[], { ...nothingKnown, missing: ['ginger'] }, before.chat.seed + 1]);
  assert.deepEqual(session.ideasOf(after).map((each) => each.title), [soup.title]);
  assert.equal(session.ideaKept(idea.id).title, soup.title);
  assert.deepEqual(session.seenIdeas(), [soup.title, 'Another']);
});

test('what the model reads of the conversation: cards and ideas as words, the last ones only', () => {
  const card = { kind: 'meal', rows: [{ part: 'protein', name: 'tofu' }, { part: 'carbs', name: null }] };
  assert.deepEqual(chat.turnsOf([{ id: '1', from: 'app', text: 'So?', card }]), [{ from: 'app', text: 'So? [protein: tofu; carbs: ?]' }]);
  assert.equal(chat.turnsOf([{ id: '1', from: 'app', text: 'These:', ideas: [soup] }])[0].text, `These: [${soup.title}]`);
  assert.equal(chat.turnsOf(Array(40).fill({ id: '1', from: 'me', text: 'x' })).length, 24);
});

test('the recipe of an idea: the question and the answer', () => {
  const request = { language: 'en', known, diet: 'vegan', without: [], dislikes: ['celery'], idea: { ...soup, minutes: 35 } };
  assert.deepEqual(chat.recipeBody(request), request);
  assert.equal(chat.recipeBody({ ...request, idea: { title: 'x' } }), null);
  assert.equal(chat.recipeBody(null), null);
  assert.equal(chat.ideaOfRecipeId(chat.ideaRecipeId('abc')), 'abc');
  assert.equal(chat.ideaOfRecipeId('3f0c-uuid'), null);
  const prompt = ideaRecipePrompt(request);
  for (const said of [soup.title, 'vegan', 'celery', '35 minutes', 'limes', 'Thai']) assert.ok(prompt.includes(said), said);

  const answer = { title: 'Another name', servings: 2, prepTime: 10, cookTime: 40, ingredients: ['400 g tofu', '2 limes'], steps: ['Simmer it all.'], stepIngredients: [[1, 2]], tags: ['soup'] };
  const draft = ideaRecipeFrom(JSON.stringify(answer), request);
  // Its name, line and time are the idea's
  assert.deepEqual([draft.title, draft.description, draft.prepTime, draft.cookTime, draft.language], [soup.title, soup.note, 10, 25, 'en']);
  assert.deepEqual(draft.stepIngredients, [[0, 1]]);
  assert.equal(ideaRecipeFrom(JSON.stringify({ ...answer, steps: [] }), request), null);
  assert.equal(ideaRecipeFrom('sorry', request), null);
});

test('what an idea asks one to buy is found among its ingredients, the closest name first', async () => {
  const { linesNamed } = await import('../src/lib/groceries.ts');
  const named = (lines, names) => [...linesNamed(lines, names)].map((index) => lines[index]);
  assert.deepEqual(named(['tofu', 'juice of 2 limes', 'coconut milk'], ['limes', 'coconut milk']), ['juice of 2 limes', 'coconut milk']);
  assert.deepEqual(named(['rice', 'rice vinegar'], ['rice vinegar']), ['rice vinegar']);
  assert.deepEqual(named(['rice', 'rice vinegar'], ['rice']), ['rice']);
  assert.deepEqual(named(['basil', 'tomatoes'], ['fresh basil']), ['basil']);
  assert.deepEqual(named(['Limette', 'Reis', 'Ricotta'], ['Limetten']), ['Limette']);
  assert.deepEqual(named(['Apfel', 'Ei', 'Eisbergsalat', 'Öl'], ['Äpfel', 'Eier', 'Öl']), ['Apfel', 'Ei', 'Öl']);
  assert.deepEqual(named(['strawberry jam', 'cherry'], ['strawberries', 'cherries']), ['strawberry jam', 'cherry']);
  assert.deepEqual(named(['Limettensaft', 'Reis'], ['Limetten']), ['Limettensaft']);
  assert.deepEqual(named(['Limettensaft', 'Limette'], ['Limetten']), ['Limette']);
  assert.deepEqual(named(['Tofu'], []), []);
});
