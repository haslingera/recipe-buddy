// Whose food preferences are on the device and on the account: one person on two devices, two people on one.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { beforeEach, test } from 'node:test';

const stand = (code) => ({ url: `data:text/javascript,${encodeURIComponent(code)}`, shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'react') return stand('export const useSyncExternalStore = () => {}');
    if (specifier === 'react-native') return stand("export const Platform = { OS: 'ios' }");
    if (specifier === './supabase') return stand('export const supabase = () => globalThis.server');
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
let user = null;
const rows = new Map();
globalThis.server = {
  from: () => ({ select: () => ({ maybeSingle: async () => ({ data: rows.get(user) ?? null, error: null }) }) }),
  rpc: async (_, { p_data: data, p_updated_at }) => {
    if (!(rows.get(user)?.updated_at > p_updated_at)) rows.set(user, { data, updated_at: p_updated_at });
    return { error: null };
  },
};

const { startFoodPreferences, releaseFoodPreferences, setFoodPreferences, syncFoodPreferences } = await import('../src/lib/foodPreferences.ts');
const diet = () => JSON.parse(kept.get('foodPreferences') ?? '{}').preferences?.diet ?? 'everything';
const signIn = (name) => {
  user = name;
  startFoodPreferences(name);
};
const row = (value, at) => ({ data: { diet: value, without: [], dislikes: [] }, updated_at: at });

let count = 0;
beforeEach(() => {
  // Each test's people are new, and the device is back to nobody's and nothing
  count += 1;
  setFoodPreferences({ diet: 'everything' });
  releaseFoodPreferences();
  rows.clear();
});

test('set before there was an account, they go with the first one', async () => {
  setFoodPreferences({ diet: 'vegan' });
  signIn(`anna${count}`);
  await syncFoodPreferences(user);
  assert.equal(rows.get(user).data.diet, 'vegan');
});

test('the newer change wins on the same account, also over a device whose clock is ahead', async () => {
  signIn(`anna${count}`);
  await syncFoodPreferences(user);
  const ahead = new Date(Date.now() + 600_000).toISOString();
  rows.set(user, row('vegan', ahead));
  await syncFoodPreferences(user);
  assert.equal(diet(), 'vegan');
  setFoodPreferences({ diet: 'vegetarian' });
  await syncFoodPreferences(user);
  assert.equal(diet(), 'vegetarian');
  assert.equal(rows.get(user).data.diet, 'vegetarian');
});

test("someone else signing in gets nothing of the person before, and keeps what they choose before the first sync", async () => {
  signIn(`anna${count}`);
  setFoodPreferences({ diet: 'vegan' });
  await syncFoodPreferences(user);
  signIn(`ben${count}`);
  assert.equal(diet(), 'everything');
  await syncFoodPreferences(user);
  assert.equal(rows.get(user), undefined);
  signIn(`anna${count}`);
  await syncFoodPreferences(user);
  assert.equal(diet(), 'vegan');
  signIn(`clara${count}`);
  rows.set(user, row('pescetarian', '2026-01-01T00:00:00+00:00'));
  setFoodPreferences({ diet: 'vegetarian' });
  await syncFoodPreferences(user);
  assert.equal(rows.get(user).data.diet, 'vegetarian');
});

test('after the account was deleted they stay, and go with the next one', async () => {
  signIn(`anna${count}`);
  setFoodPreferences({ diet: 'vegan' });
  await syncFoodPreferences(user);
  releaseFoodPreferences();
  assert.equal(diet(), 'vegan');
  signIn(`again${count}`);
  await syncFoodPreferences(user);
  assert.equal(rows.get(user).data.diet, 'vegan');
});
