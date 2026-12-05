import * as Crypto from 'expo-crypto';
import type { SQLiteDatabase } from 'expo-sqlite';

import type { Cookbook, CookbookInput } from '@/types/recipe';

import type { SyncCookbook } from './repository';

// Cookbooks in SQLite (iOS and Android), with the same sync bookkeeping as recipes (see recipes.ts)

type CookbookRow = {
  id: string;
  name: string;
  description: string | null;
  collection_id: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  changed: number;
  on_account: number;
};

function toCookbook(row: CookbookRow): Cookbook {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    collectionId: row.collection_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toSyncCookbook(row: CookbookRow): SyncCookbook {
  return { ...toCookbook(row), deletedAt: row.deleted_at };
}

export async function listCookbooks(db: SQLiteDatabase): Promise<Cookbook[]> {
  const rows = await db.getAllAsync<CookbookRow>('SELECT * FROM cookbooks WHERE deleted_at IS NULL');
  return rows.map(toCookbook).sort((a, b) => a.name.localeCompare(b.name));
}

export async function createCookbook(db: SQLiteDatabase, input: CookbookInput, collectionId: string | null): Promise<string> {
  const id = Crypto.randomUUID();
  const now = new Date().toISOString();
  await db.runAsync(
    `INSERT INTO cookbooks (id, name, description, collection_id, created_at, updated_at, changed, on_account)
     VALUES (?, ?, ?, ?, ?, ?, 1, 0)`,
    id,
    input.name,
    input.description,
    collectionId,
    now,
    now,
  );
  return id;
}

export async function updateCookbook(db: SQLiteDatabase, id: string, input: CookbookInput) {
  await db.runAsync(
    'UPDATE cookbooks SET name = ?, description = ?, updated_at = ?, changed = 1 WHERE id = ? AND deleted_at IS NULL',
    input.name,
    input.description,
    new Date().toISOString(),
    id,
  );
}

/** Kept as a delete mark while the account has it, like a recipe. */
export async function deleteCookbook(db: SQLiteDatabase, id: string) {
  const now = new Date().toISOString();
  await db.runAsync(
    'UPDATE cookbooks SET deleted_at = ?, updated_at = ?, changed = 1, description = NULL WHERE id = ? AND on_account = 1',
    now,
    now,
    id,
  );
  await db.runAsync('DELETE FROM cookbooks WHERE id = ? AND on_account = 0', id);
}

// Sync bookkeeping

export async function changedCookbooks(db: SQLiteDatabase): Promise<SyncCookbook[]> {
  const rows = await db.getAllAsync<CookbookRow>('SELECT * FROM cookbooks WHERE changed = 1 ORDER BY updated_at');
  return rows.map(toSyncCookbook);
}

export async function markCookbookUploaded(db: SQLiteDatabase, id: string, updatedAt: string) {
  await db.runAsync('DELETE FROM cookbooks WHERE id = ? AND updated_at = ? AND deleted_at IS NOT NULL', id, updatedAt);
  await db.runAsync('UPDATE cookbooks SET changed = 0, on_account = 1 WHERE id = ? AND updated_at = ?', id, updatedAt);
}

export async function applyRemoteCookbook(db: SQLiteDatabase, cookbook: SyncCookbook): Promise<boolean> {
  const local = await db.getFirstAsync<CookbookRow>('SELECT * FROM cookbooks WHERE id = ?', cookbook.id);
  // A newer change made here wins, and goes up next
  if (local?.changed && local.updated_at >= cookbook.updatedAt) return false;
  if (
    local
      ? !local.changed && local.updated_at === cookbook.updatedAt && local.collection_id === cookbook.collectionId
      : cookbook.deletedAt
  ) {
    return false;
  }
  if (cookbook.deletedAt) {
    await db.runAsync('DELETE FROM cookbooks WHERE id = ?', cookbook.id);
    return true;
  }
  await db.runAsync(
    `INSERT OR REPLACE INTO cookbooks (id, name, description, collection_id, created_at, updated_at, deleted_at, changed,
       on_account)
     VALUES (?, ?, ?, ?, ?, ?, NULL, 0, 1)`,
    cookbook.id,
    cookbook.name,
    cookbook.description,
    cookbook.collectionId,
    cookbook.createdAt,
    cookbook.updatedAt,
  );
  return true;
}

/**
 * See `SyncStore.adopt`, for cookbooks: before the recipes are adopted, so one taken over under a new id keeps its
 * recipes (their lists are changed to the new id). Returns how many got a new id.
 */
export async function adoptCookbooks(db: SQLiteDatabase, defaultId: string, known: string[]): Promise<number> {
  let moved = 0;
  await db.withTransactionAsync(async () => {
    await db.runAsync('UPDATE cookbooks SET collection_id = ? WHERE changed = 1 AND collection_id IS NULL', defaultId);
    const strangers = (
      await db.getAllAsync<CookbookRow>('SELECT * FROM cookbooks WHERE changed = 1 AND collection_id IS NOT NULL')
    ).filter((row) => !known.includes(row.collection_id!));
    moved = strangers.length;
    for (const row of strangers) {
      await db.runAsync('DELETE FROM cookbooks WHERE id = ?', row.id);
      if (row.deleted_at) continue;
      const id = Crypto.randomUUID();
      await db.runAsync(
        `INSERT INTO cookbooks (id, name, description, collection_id, created_at, updated_at, changed, on_account)
         VALUES (?, ?, ?, ?, ?, ?, 1, 0)`,
        id,
        row.name,
        row.description,
        defaultId,
        row.created_at,
        row.updated_at,
      );
      // The recipes in it follow; they are changed recipes of the same account, adopted next
      const members = await db.getAllAsync<{ id: string; cookbook_ids: string }>(
        'SELECT id, cookbook_ids FROM recipes WHERE cookbook_ids LIKE ?',
        `%"${row.id}"%`,
      );
      for (const member of members) {
        const ids = (JSON.parse(member.cookbook_ids) as string[]).map((other) => (other === row.id ? id : other));
        await db.runAsync('UPDATE recipes SET cookbook_ids = ? WHERE id = ?', JSON.stringify(ids), member.id);
      }
    }
  });
  return moved;
}

/** See `SyncStore.dropOutside`, for cookbooks. */
export async function dropCookbooksOutside(db: SQLiteDatabase, known: string[]): Promise<number> {
  const gone = (
    await db.getAllAsync<CookbookRow>('SELECT * FROM cookbooks WHERE changed = 0 AND collection_id IS NOT NULL')
  ).filter((row) => !known.includes(row.collection_id!));
  for (const row of gone) await db.runAsync('DELETE FROM cookbooks WHERE id = ?', row.id);
  return gone.length;
}

export async function forgetCookbooks(db: SQLiteDatabase) {
  await db.execAsync(`
    DELETE FROM cookbooks WHERE deleted_at IS NOT NULL;
    UPDATE cookbooks SET changed = 1, on_account = 0;
  `);
}
