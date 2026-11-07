import { Dexie, type EntityTable } from 'dexie';
import * as Crypto from 'expo-crypto';
import type { ReactNode } from 'react';

import type { Recipe, RecipeInput } from '@/types/recipe';

import type { RecipeRepository } from './repository';

export type { RecipeRepository } from './repository';

// IndexedDB instead of SQLite on the web: SQLite's browser storage locks the file to one tab,
// IndexedDB works in any number of tabs at once.

type RecipeDatabase = Dexie & { recipes: EntityTable<Recipe, 'id'> };

// Created lazily so static rendering at build time (Node, no IndexedDB) never touches them.
let database: RecipeDatabase | null = null;
let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();

function getDatabase(): RecipeDatabase {
  if (!database) {
    database = new Dexie('recipebuddy') as RecipeDatabase;
    // Schema changes: add a new version() with the changed stores and an upgrade(), never edit old ones.
    database.version(1).stores({ recipes: 'id, updatedAt' });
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
    await getDatabase().recipes.update(id, { ...input, updatedAt: new Date().toISOString() });
    notify();
  },
  remove: async (id) => {
    await getDatabase().recipes.delete(id);
    notify();
  },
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
