import { Dexie, type EntityTable } from 'dexie';
import * as Crypto from 'expo-crypto';
import type { ReactNode } from 'react';

import type { Recipe, RecipeInput } from '@/types/recipe';

import type { PhotoFile, RecipeRepository } from './repository';

export type { RecipeRepository } from './repository';

// IndexedDB instead of SQLite on the web: SQLite's browser storage locks the file to one tab,
// IndexedDB works in any number of tabs at once.

type PhotoRecord = { id: string; blob: Blob };
type RecipeDatabase = Dexie & { recipes: EntityTable<Recipe, 'id'>; images: EntityTable<PhotoRecord, 'id'> };

// Created lazily so static rendering at build time (Node, no IndexedDB) never touches them.
let database: RecipeDatabase | null = null;
let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();

function getDatabase(): RecipeDatabase {
  if (!database) {
    database = new Dexie('recipebuddy') as RecipeDatabase;
    // Schema changes: add a new version() with the changed stores and an upgrade(), never edit old ones.
    database.version(1).stores({ recipes: 'id, updatedAt' });
    // Cover photos, as image files. A recipe's `imagePath` is the id of its photo.
    database.version(2).stores({ recipes: 'id, updatedAt', images: 'id' });
  }
  return database;
}

function getChannel(): BroadcastChannel | null {
  if (!channel && typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('recipebuddy-recipes');
    channel.onmessage = () => listeners.forEach((listener) => listener());
  }
  return channel;
}

function notify() {
  listeners.forEach((listener) => listener());
  getChannel()?.postMessage('changed');
}

// Object URLs of photos already read, so a photo is read from the database once and then reused
const photoUrls = new Map<string, string>();

async function savePhoto(photo: PhotoFile): Promise<string> {
  const blob = await (await fetch(photo.uri)).blob();
  const id = Crypto.randomUUID();
  await getDatabase().images.add({ id, blob });
  return id;
}

async function removePhoto(id: string | null) {
  if (!id) return;
  await getDatabase().images.delete(id);
  const url = photoUrls.get(id);
  if (url) URL.revokeObjectURL(url);
  photoUrls.delete(id);
}

async function photoUrl(id: string): Promise<string | null> {
  const cached = photoUrls.get(id);
  if (cached) return cached;
  const record = await getDatabase().images.get(id);
  if (!record) return null;
  const url = URL.createObjectURL(record.blob);
  photoUrls.set(id, url);
  return url;
}

const repository: RecipeRepository = {
  list: () => getDatabase().recipes.orderBy('updatedAt').reverse().toArray(),
  get: async (id) => (await getDatabase().recipes.get(id)) ?? null,
  create: async (input: RecipeInput) => {
    const id = Crypto.randomUUID();
    const now = new Date().toISOString();
    await getDatabase().recipes.add({ ...input, id, createdAt: now, updatedAt: now });
    notify();
    return id;
  },
  update: async (id, input) => {
    const before = await getDatabase().recipes.get(id);
    await getDatabase().recipes.update(id, { ...input, updatedAt: new Date().toISOString() });
    if (before?.imagePath && before.imagePath !== input.imagePath) await removePhoto(before.imagePath);
    notify();
  },
  remove: async (id) => {
    const before = await getDatabase().recipes.get(id);
    await getDatabase().recipes.delete(id);
    await removePhoto(before?.imagePath ?? null);
    notify();
  },
  savePhoto,
  photoUrl,
  subscribe: (listener) => {
    getChannel();
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

export function DatabaseProvider({ children }: { children: ReactNode }) {
  return children;
}

export function useRecipeRepository(): RecipeRepository {
  return repository;
}
