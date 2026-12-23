import type { Recipe } from '@/types/recipe';

import { rememberRead } from './lastRead';

/** What says that a recipe is still the one read before: every change moves `updatedAt`, only sync changes the others alone. */
type Version = Pick<Recipe, 'updatedAt' | 'collectionId' | 'addedBy'>;

const sameVersion = (a: Version, b: Version) => a.updatedAt === b.updatedAt && a.collectionId === b.collectionId && a.addedBy === b.addedBy;

/**
 * The list of recipes as storage last read it, handed to every screen that asks until something changes. Several are
 * mounted at once (each tab, the row menus) and each asks when it opens, is come back to or hears of a change: without
 * this every one of them read and parsed every recipe again.
 *
 * A recipe that didn't change stays the same object from one read to the next, and so does the whole list when nothing
 * in it did, so a screen setting it as its state renders nothing. Nobody may change what it hands out.
 *
 * `read` gets the recipe it had before, by id, for a storage that can save itself the parsing. `forget` has to be called
 * after every write, before anyone is told of it.
 */
export function recipeList(read: (known: (id: string, version: Version) => Recipe | undefined) => Promise<Recipe[]>) {
  let last: Recipe[] = [];
  let byId = new Map<string, Recipe>();
  let current: Promise<Recipe[]> | null = null;

  const known = (id: string, version: Version) => {
    const recipe = byId.get(id);
    return recipe && sameVersion(recipe, version) ? recipe : undefined;
  };

  return {
    get(): Promise<Recipe[]> {
      if (current) return current;
      const reading: Promise<Recipe[]> = read(known).then(
        (recipes) => {
          const next = recipes.map((recipe) => known(recipe.id, recipe) ?? recipe);
          // Something was written meanwhile: right for whoever asked before that, but not to be kept
          if (current !== reading) return next;
          if (next.length !== last.length || next.some((recipe, index) => recipe !== last[index])) {
            last = next;
            byId = new Map(next.map((recipe) => [recipe.id, recipe]));
          }
          rememberRead(last);
          return last;
        },
        (error) => {
          if (current === reading) current = null;
          throw error;
        },
      );
      current = reading;
      return reading;
    },
    /** `everything` also after a write that changed recipes without moving their `updatedAt`: none counts as known then. */
    forget(everything = false) {
      current = null;
      if (everything) byId = new Map();
    },
  };
}

/** How long changes from the account are gathered before the screens hear of them. */
const gatherMs = 300;

/**
 * Tells of the changes a download brings: the first at once, the ones after it together every `gatherMs`, and the rest
 * with `flush` at its end. Told one by one, every recipe of a first sync had every screen read the whole list again.
 */
export function gathered<Part>(tell: (part?: Part) => void) {
  // What wasn't told of yet; `undefined` in it is everything
  const waiting = new Set<Part | undefined>();
  let timer: ReturnType<typeof setTimeout> | null = null;

  const flush = () => {
    if (timer) clearTimeout(timer);
    timer = null;
    const parts = waiting.has(undefined) ? [undefined] : [...waiting];
    waiting.clear();
    parts.forEach((part) => tell(part));
  };

  return {
    add(part?: Part) {
      waiting.add(part);
      if (timer) return;
      flush();
      timer = setTimeout(flush, gatherMs);
    },
    flush,
  };
}
