import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import { addedTimes } from '@/lib/groceries';
import type { GroceryInput, GroceryItem, GroceryPlace } from '@/types/recipe';

import type { SyncGroceryItem } from './repository';

// The grocery list in SQLite (iOS and Android), with the same sync bookkeeping as recipes (see recipes.ts)

type GroceryRow = {
  id: string;
  name: string;
  amount: number | null;
  unit: string;
  recipe_id: string | null;
  recipe_title: string | null;
  added_by: string | null;
  ticked_at: string | null;
  collection_id: string | null;
  position: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  changed: number;
  on_account: number;
};

function toItem(row: GroceryRow): GroceryItem {
  return {
    id: row.id,
    name: row.name,
    amount: row.amount,
    unit: row.unit,
    recipeId: row.recipe_id,
    recipeTitle: row.recipe_title,
    addedBy: row.added_by,
    tickedAt: row.ticked_at,
    collectionId: row.collection_id,
    position: row.position ?? row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toSyncItem(row: GroceryRow): SyncGroceryItem {
  return { ...toItem(row), deletedAt: row.deleted_at };
}

const columns = `(id, name, amount, unit, recipe_id, recipe_title, added_by, ticked_at, collection_id, position, created_at,
  updated_at, deleted_at, changed, on_account)`;

async function insert(db: SQLiteDatabase, item: SyncGroceryItem, changed: 0 | 1, onAccount: 0 | 1, replace = false) {
  await db.runAsync(
    `INSERT ${replace ? 'OR REPLACE ' : ''}INTO groceries ${columns} VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    item.id,
    item.name,
    item.amount,
    item.unit,
    item.recipeId,
    item.recipeTitle,
    item.addedBy,
    item.tickedAt,
    item.collectionId,
    item.position,
    item.createdAt,
    item.updatedAt,
    item.deletedAt,
    changed,
    onAccount,
  );
}

export async function listGroceries(db: SQLiteDatabase): Promise<GroceryItem[]> {
  // The screens put them in order (`groceryRows`), as plain text, which SQLite's own order is too
  const rows = await db.getAllAsync<GroceryRow>(
    'SELECT * FROM groceries WHERE deleted_at IS NULL ORDER BY COALESCE(position, created_at)',
  );
  return rows.map(toItem);
}

export async function addGroceries(
  db: SQLiteDatabase,
  items: GroceryInput[],
  collectionId: string | null,
  place?: GroceryPlace,
): Promise<GroceryItem[]> {
  const times = addedTimes(items.length, Date.now(), place);
  const added = items.map((input, index) => ({
    ...input,
    id: Crypto.randomUUID(),
    addedBy: null,
    tickedAt: null,
    collectionId,
    position: times[index].position,
    createdAt: times[index].createdAt,
    updatedAt: times[index].createdAt,
  }));
  await db.withTransactionAsync(async () => {
    for (const item of added) await insert(db, { ...item, deletedAt: null }, 1, 0);
  });
  return added;
}

export async function tickGroceries(db: SQLiteDatabase, ids: string[], ticked: boolean, position?: string) {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      if (position === undefined)
        await db.runAsync(
          'UPDATE groceries SET ticked_at = ?, updated_at = ?, changed = 1 WHERE id = ? AND deleted_at IS NULL',
          ticked ? now : null,
          now,
          id,
        );
      else
        await db.runAsync(
          'UPDATE groceries SET ticked_at = ?, position = ?, updated_at = ?, changed = 1 WHERE id = ? AND deleted_at IS NULL',
          ticked ? now : null,
          position,
          now,
          id,
        );
    }
  });
}

/** The first item takes the change; the others of the row go (see `RecipeRepository.editGroceries`). */
export async function editGroceries(db: SQLiteDatabase, ids: string[], change: Pick<GroceryItem, 'name' | 'amount' | 'unit'>) {
  const [first, ...rest] = ids;
  if (!first) return;
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE groceries SET name = ?, amount = ?, unit = ?, updated_at = ?, changed = 1 WHERE id = ? AND deleted_at IS NULL',
    change.name,
    change.amount,
    change.unit,
    now,
    first,
  );
  if (rest.length) await removeGroceries(db, rest);
}

/** Kept as a delete mark while the account has it, like a recipe. */
export async function removeGroceries(db: SQLiteDatabase, ids: string[]) {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const id of ids) {
      await db.runAsync('UPDATE groceries SET deleted_at = ?, updated_at = ?, changed = 1 WHERE id = ? AND on_account = 1', now, now, id);
      await db.runAsync('DELETE FROM groceries WHERE id = ? AND on_account = 0', id);
    }
  });
}

/** Undo of a removal: a delete mark comes back to life; an item already gone is written again with its own id. */
export async function restoreGroceries(db: SQLiteDatabase, items: GroceryItem[]) {
  const now = new Date().toISOString();
  await db.withTransactionAsync(async () => {
    for (const item of items) {
      const kept = await db.getFirstAsync<{ on_account: number }>('SELECT on_account FROM groceries WHERE id = ?', item.id);
      // Newer than the delete mark, so sync brings it back everywhere
      await insert(db, { ...item, updatedAt: now, deletedAt: null }, 1, kept?.on_account ? 1 : 0, true);
    }
  });
}

// Sync bookkeeping

export async function changedGroceries(db: SQLiteDatabase): Promise<SyncGroceryItem[]> {
  const rows = await db.getAllAsync<GroceryRow>('SELECT * FROM groceries WHERE changed = 1 ORDER BY updated_at');
  return rows.map(toSyncItem);
}

export async function markGroceryUploaded(db: SQLiteDatabase, id: string, updatedAt: string) {
  await db.runAsync('DELETE FROM groceries WHERE id = ? AND updated_at = ? AND deleted_at IS NOT NULL', id, updatedAt);
  await db.runAsync('UPDATE groceries SET changed = 0, on_account = 1 WHERE id = ? AND updated_at = ?', id, updatedAt);
}

export async function applyRemoteGrocery(db: SQLiteDatabase, item: SyncGroceryItem): Promise<boolean> {
  const local = await db.getFirstAsync<GroceryRow>('SELECT * FROM groceries WHERE id = ?', item.id);
  // A newer change made here wins, and goes up next
  if (local?.changed && local.updated_at >= item.updatedAt) return false;
  if (
    local
      ? !local.changed && local.updated_at === item.updatedAt && local.collection_id === item.collectionId &&
        local.added_by === item.addedBy
      : item.deletedAt
  ) {
    return false;
  }
  if (item.deletedAt) {
    await db.runAsync('DELETE FROM groceries WHERE id = ?', item.id);
    return true;
  }
  await insert(db, { ...item, deletedAt: null }, 0, 1, true);
  return true;
}

/** See `SyncStore.adoptGroceries`. */
export async function adoptGroceries(db: SQLiteDatabase, listId: string, known: string[]): Promise<number> {
  let moved = 0;
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE groceries SET collection_id = ? WHERE changed = 1 AND collection_id IS NULL', listId);
    const strangers = (
      await db.getAllAsync<GroceryRow>('SELECT * FROM groceries WHERE changed = 1 AND collection_id IS NOT NULL')
    ).filter((row) => !known.includes(row.collection_id!));
    moved = strangers.length;
    for (const row of strangers) {
      await db.runAsync('DELETE FROM groceries WHERE id = ?', row.id);
      if (row.deleted_at) continue;
      await insert(db, { ...toSyncItem(row), id: Crypto.randomUUID(), collectionId: listId, addedBy: null }, 1, 0);
    }
  });
  return moved;
}

/** See `SyncStore.dropOutside`, for grocery items. */
export async function dropGroceriesOutside(db: SQLiteDatabase, known: string[]): Promise<number> {
  const gone = (
    await db.getAllAsync<GroceryRow>('SELECT * FROM groceries WHERE changed = 0 AND collection_id IS NOT NULL')
  ).filter((row) => !known.includes(row.collection_id!));
  for (const row of gone) await db.runAsync('DELETE FROM groceries WHERE id = ?', row.id);
  return gone.length;
}

export async function forgetGroceries(db: SQLiteDatabase) {
  await db.execAsync(`
    DELETE FROM groceries WHERE deleted_at IS NOT NULL;
    UPDATE groceries SET changed = 1, on_account = 0;
  `);
}
