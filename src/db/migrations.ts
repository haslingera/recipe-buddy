import type { SQLiteDatabase } from 'expo-sqlite';

const DATABASE_VERSION = 11;

/** Runs once per app start, before any screen renders. Add new steps below; never edit old ones. */
export async function migrateDb(db: SQLiteDatabase) {
  // Changes go into a log beside the file: much faster to write, and reading never waits for a write (a sync)
  await db.execAsync('PRAGMA journal_mode = WAL');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  let version = row?.user_version ?? 0;
  if (version >= DATABASE_VERSION) return;

  if (version === 0) {
    await db.execAsync(`
      CREATE TABLE recipes (
        id TEXT PRIMARY KEY NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        servings INTEGER,
        prep_time INTEGER,
        cook_time INTEGER,
        ingredients TEXT NOT NULL DEFAULT '[]',
        steps TEXT NOT NULL DEFAULT '[]',
        image_path TEXT,
        source_note TEXT,
        source_url TEXT,
        tags TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
    version = 1;
  }

  if (version === 1) {
    // Sync bookkeeping: `deleted_at` keeps a deleted recipe as a mark until the account has it too, `changed` says it
    // needs uploading, `on_account` that the account has it (only those need a delete mark). Every recipe so far is
    // only on this device.
    await db.execAsync(`
      ALTER TABLE recipes ADD COLUMN deleted_at TEXT;
      ALTER TABLE recipes ADD COLUMN changed INTEGER NOT NULL DEFAULT 1;
      ALTER TABLE recipes ADD COLUMN on_account INTEGER NOT NULL DEFAULT 0;
    `);
    version = 2;
  }

  if (version === 2) {
    // The person's own notes on a recipe
    await db.execAsync('ALTER TABLE recipes ADD COLUMN notes TEXT;');
    version = 3;
  }

  if (version === 3) {
    // The person's own rating of a recipe, 1 to 5
    await db.execAsync('ALTER TABLE recipes ADD COLUMN rating INTEGER;');
    version = 4;
  }

  if (version === 4) {
    // The collection a recipe is in (phase 7). Null while it is on no account; sync fills it in.
    await db.execAsync('ALTER TABLE recipes ADD COLUMN collection_id TEXT;');
    version = 5;
  }

  if (version === 5) {
    // Who added a recipe to its collection (phase 7), as sync brings it
    await db.execAsync('ALTER TABLE recipes ADD COLUMN added_by TEXT;');
    version = 6;
  }

  if (version === 6) {
    // Cookbooks: lists a recipe can be in (any number of them), with the same sync bookkeeping as recipes
    await db.execAsync(`
      ALTER TABLE recipes ADD COLUMN cookbook_ids TEXT NOT NULL DEFAULT '[]';
      CREATE TABLE cookbooks (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        description TEXT,
        collection_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        changed INTEGER NOT NULL DEFAULT 1,
        on_account INTEGER NOT NULL DEFAULT 0
      );
    `);
    version = 7;
  }

  if (version === 7) {
    // The grocery list: one row per thing put on it, with the same sync bookkeeping as recipes
    await db.execAsync(`
      CREATE TABLE groceries (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        amount REAL,
        unit TEXT NOT NULL DEFAULT '',
        recipe_id TEXT,
        recipe_title TEXT,
        added_by TEXT,
        ticked_at TEXT,
        collection_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        deleted_at TEXT,
        changed INTEGER NOT NULL DEFAULT 1,
        on_account INTEGER NOT NULL DEFAULT 0
      );
    `);
    version = 8;
  }

  if (version === 8) {
    // The language a recipe is written in and its translations (JSON), made when another language needs them
    await db.execAsync(`
      ALTER TABLE recipes ADD COLUMN language TEXT;
      ALTER TABLE recipes ADD COLUMN translations TEXT NOT NULL DEFAULT '{}';
    `);
    version = 9;
  }

  if (version === 9) {
    // Where a grocery item is in the list, so one can be written between two rows; until now, when it was added
    await db.execAsync(`
      ALTER TABLE groceries ADD COLUMN position TEXT;
      UPDATE groceries SET position = created_at;
    `);
    version = 10;
  }

  if (version === 10) {
    // A recipe's nutrition (JSON), worked out from its ingredients the first time it is opened
    await db.execAsync('ALTER TABLE recipes ADD COLUMN nutrition TEXT;');
    version = 11;
  }

  await db.execAsync(`PRAGMA user_version = ${DATABASE_VERSION}`);
}
