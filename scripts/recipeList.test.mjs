import assert from 'node:assert/strict';
import { register } from 'node:module';
import { test } from 'node:test';

register('./tsResolve.mjs', import.meta.url);
const { gathered, recipeList } = await import('../src/db/recipeList.ts');

const recipe = (id, updatedAt = '1', more = {}) => ({ id, updatedAt, collectionId: null, addedBy: null, ...more });

/** A storage that hands out new objects on every read, as a database does, and counts the reads. */
function storage(rows) {
  const state = { rows, reads: 0 };
  const list = recipeList(async () => {
    state.reads += 1;
    return state.rows.map((row) => ({ ...row }));
  });
  return { state, list };
}

test('everyone who asks gets the one list, read once, until something is written', async () => {
  const { state, list } = storage([recipe('a'), recipe('b')]);
  const [first, second] = await Promise.all([list.get(), list.get()]);
  assert.equal(first, second);
  assert.equal(await list.get(), first);
  assert.equal(state.reads, 1);

  // Written, but nothing in it changed: the same list still
  list.forget();
  assert.equal(await list.get(), first);
  assert.equal(state.reads, 2);
});

test('a changed recipe is a new object, the others stay the same ones', async () => {
  const { state, list } = storage([recipe('a'), recipe('b'), recipe('c')]);
  const before = await list.get();
  // An edit moves `updatedAt`; sync can change the collection alone
  state.rows = [recipe('b', '2'), recipe('a'), recipe('c', '1', { collectionId: 'home' })];
  list.forget();
  const after = await list.get();
  assert.notEqual(after, before);
  assert.deepEqual(after.map((row) => row.id), ['b', 'a', 'c']);
  assert.notEqual(after[0], before[1]);
  assert.equal(after[1], before[0]);
  assert.equal(after[2].collectionId, 'home');

  state.rows = state.rows.slice(1);
  list.forget();
  assert.deepEqual((await list.get()).map((row) => row.id), ['a', 'c']);
});

test('after a write that left `updatedAt` as it was, everything is read afresh', async () => {
  const { state, list } = storage([recipe('a', '1', { cookbookIds: ['old'] })]);
  await list.get();
  state.rows = [recipe('a', '1', { cookbookIds: ['new'] })];
  list.forget(true);
  assert.deepEqual((await list.get())[0].cookbookIds, ['new']);
  // And stays right at the next read
  list.forget();
  assert.deepEqual((await list.get())[0].cookbookIds, ['new']);
});

test('a read overtaken by a write is not kept, nor is one that failed', async () => {
  const waiting = [];
  const list = recipeList(() => new Promise((done, fail) => waiting.push({ done, fail })));
  const old = list.get();
  list.forget();
  const next = list.get();
  waiting[1].done([recipe('new')]);
  assert.equal((await next)[0].id, 'new');
  waiting[0].done([recipe('old')]);
  assert.equal((await old)[0].id, 'old');
  assert.equal((await list.get())[0].id, 'new');

  list.forget();
  const failing = list.get();
  waiting[2].fail(new Error('locked'));
  await assert.rejects(failing);
  const again = list.get();
  waiting[3].done([recipe('back')]);
  assert.equal((await again)[0].id, 'back');
});

test('changes of a download are told at once, then gathered, and the rest at its end', () => {
  const told = [];
  const changes = gathered((part) => told.push(part ?? 'all'));
  changes.add('groceries');
  assert.deepEqual(told, ['groceries']);
  changes.add();
  changes.add('groceries');
  changes.add();
  assert.deepEqual(told, ['groceries']);
  // Everything covers the groceries too
  changes.flush();
  assert.deepEqual(told, ['groceries', 'all']);
  changes.flush();
  assert.deepEqual(told, ['groceries', 'all']);
});
