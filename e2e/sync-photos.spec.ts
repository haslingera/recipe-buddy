// Photos on their way to the account, against a made-up server (nothing leaves the browser): a photo too big for it is
// scaled down first, and one it refuses holds up only its own recipe.
import { expect, test, type Page } from '@playwright/test';

import { collectErrors, curry, writeRecipe } from './helpers';

const project = 'nmjrmqyjvuxtlrpmbfze';
const userId = '00000000-0000-4000-8000-000000000001';
const collectionId = '00000000-0000-4000-8000-000000000002';
const maxPhotoBytes = 2 * 1024 * 1024;

/** An account's server with nothing on it yet. It refuses the photos named in `refused`, like one of the wrong kind. */
async function fakeServer(page: Page) {
  const server = { refused: new Set<string>(), photos: new Map<string, Uint8Array>(), saved: [] as string[], looks: 0, recipes: [] as object[], loading: 0, mostLoading: 0 };
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await page.routeWebSocket(new RegExp(project), () => {});
  await page.route(`https://${project}.supabase.co/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers, json: body });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (path.startsWith('/storage/v1/object/photos/') && request.method() === 'POST') {
      const name = path.split('/').pop()!;
      const bytes = request.postDataBuffer() ?? new Uint8Array();
      if (server.refused.has(name) || bytes.byteLength > maxPhotoBytes) {
        return json({ statusCode: '413', error: 'Payload too large', message: 'The object exceeded the maximum allowed size' }, 400);
      }
      server.photos.set(name, bytes);
      return json({ Key: `photos/${name}`, Id: name });
    }
    if (path === '/rest/v1/rpc/my_collections') {
      return json([{ id: collectionId, name: null, is_default: true, role: 'owner', owner_id: userId, owner_name: 'Ann', others: [] }]);
    }
    if (path === '/rest/v1/rpc/save_recipe') {
      server.saved.push(request.postDataJSON().p_data.title);
      return json([{ saved: true, unused_photo: null }]);
    }
    if (path === '/rest/v1/rpc/my_name') return json('Ann');
    if (path === '/rest/v1/recipes') {
      server.looks += 1;
      return json(server.recipes);
    }
    if (path.startsWith('/storage/v1/object/') && request.method() === 'GET') {
      server.loading += 1;
      server.mostLoading = Math.max(server.mostLoading, server.loading);
      await new Promise((done) => setTimeout(done, 150));
      server.loading -= 1;
      const known = server.photos.has(path.split('/').pop()!);
      // A picture of one pixel (a browser looks at the bytes, not at what they are called)
      return known ? route.fulfill({ headers, contentType: 'image/jpeg', body: 'GIF89a\x01\x00\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;' }) : json({ message: 'Object not found' }, 404);
    }
    return json([]);
  });
  return server;
}

/** Gives a stored recipe a cover of this size, as detailed as a photo gets, and returns its name and bytes. */
async function giveCover(page: Page, title: string, width: number) {
  return page.evaluate(
    async ({ title, width }) => {
      const canvas = new OffscreenCanvas(width, (width * 3) / 4);
      const context = canvas.getContext('2d')!;
      const pixels = context.createImageData(canvas.width, canvas.height);
      // Coarse noise: detail that is still there, but small, once it is scaled down
      for (let index = 0; index < pixels.data.length; index += 1) pixels.data[index] = index % 4 === 3 ? 255 : 100 + Math.random() * 60;
      context.putImageData(pixels, 0, 0);
      const blob = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 });
      const name = `${crypto.randomUUID()}.jpg`;
      const database = await new Promise<IDBDatabase>((done, failed) => {
        const request = indexedDB.open('recipebuddy');
        request.onsuccess = () => done(request.result);
        request.onerror = () => failed(request.error);
      });
      await new Promise<void>((done, failed) => {
        const transaction = database.transaction(['recipes', 'images'], 'readwrite');
        transaction.objectStore('images').put({ id: name, blob });
        const recipes = transaction.objectStore('recipes');
        const all = recipes.getAll();
        all.onsuccess = () => recipes.put({ ...all.result.find((recipe) => recipe.title === title), imagePath: name });
        transaction.oncomplete = () => done();
        transaction.onerror = () => failed(transaction.error);
      });
      database.close();
      return { name, size: blob.size };
    },
    { title, width },
  );
}

async function signIn(page: Page) {
  await page.evaluate(
    ({ project, userId }) => {
      const part = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
      const expires = Math.floor(Date.now() / 1000) + 86_400;
      const user = { id: userId, aud: 'authenticated', email: 'ann@recipe-buddy.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
      const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: userId, exp: expires })}.c2lnbmF0dXJl`;
      const session = { access_token: token, refresh_token: 'made-up', token_type: 'bearer', expires_in: 86_400, expires_at: expires, user };
      localStorage.setItem(`sb-${project}-auth-token`, JSON.stringify(session));
    },
    { project, userId },
  );
}

test('a photo too big for the account goes up smaller, and a refused one holds up only its own recipe', async ({ page }) => {
  const errors = collectErrors(page);
  const server = await fakeServer(page);
  for (const title of ['Big photo', 'Refused photo', 'No photo']) await writeRecipe(page, { ...curry, title });
  const big = await giveCover(page, 'Big photo', 3200);
  expect(big.size).toBeGreaterThan(maxPhotoBytes);
  const refused = await giveCover(page, 'Refused photo', 400);
  server.refused.add(refused.name);

  await signIn(page);
  await page.goto('/settings');

  // The other recipes go up, what changed elsewhere is still looked for, and the settings say that one waits
  await expect(page.getByText('1 change is waiting on this device')).toBeVisible();
  expect(server.saved.sort()).toEqual(['Big photo', 'No photo']);
  expect(server.looks).toBeGreaterThan(0);

  const size = await page.evaluate(async (bytes) => {
    const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)]));
    return [bitmap.width, bitmap.height];
  }, [...server.photos.get(big.name)!]);
  expect(size).toEqual([1600, 1200]);

  // It waits quietly instead of trying round and round
  const looks = server.looks;
  await page.waitForTimeout(4000);
  expect(server.looks).toBe(looks);

  // Once the photo is taken, its recipe goes up too
  server.refused.clear();
  await page.getByRole('button', { name: /Sync now/ }).click();
  await expect(page.getByText(/^Synced /)).toBeVisible();
  expect(server.saved.sort()).toEqual(['Big photo', 'No photo', 'Refused photo']);
  expect(server.photos.has(refused.name)).toBe(true);
  expect(errors).toEqual([]);
});

test('a new device gets every recipe of the account with its photo, several photos at a time', async ({ page }) => {
  const errors = collectErrors(page);
  const server = await fakeServer(page);
  const time = (index: number) => new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString();
  server.recipes = Array.from({ length: 24 }, (_, index) => {
    // The last one's photo is gone from the server: the recipe comes without it
    if (index < 23) server.photos.set(`photo-${index}.jpg`, new Uint8Array());
    return {
      id: `00000000-0000-4000-9000-${String(index).padStart(12, '0')}`,
      collection_id: collectionId,
      user_id: userId,
      data: { title: `Shared dish ${index}`, description: null, servings: 2, prepTime: null, cookTime: null, ingredients: [], steps: [], sourceNote: null, sourceUrl: null, tags: [], language: 'en' },
      image_path: `photo-${index}.jpg`,
      created_at: time(index),
      updated_at: time(index),
      deleted_at: null,
      synced_at: time(index),
    };
  });

  await page.goto('/');
  await signIn(page);
  await page.goto('/');
  // On the page without loading it again, the newest first
  await expect(page.getByText('Shared dish 23', { exact: true })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Photo of Shared dish 22' })).toBeVisible();

  const stored = () =>
    page.evaluate(async () => {
      const database = await new Promise<IDBDatabase>((done) => {
        const request = indexedDB.open('recipebuddy');
        request.onsuccess = () => done(request.result);
      });
      const count = (store: string) => new Promise<number>((done) => (database.transaction(store).objectStore(store).count().onsuccess = (event) => done((event.target as IDBRequest<number>).result)));
      const counts = [await count('recipes'), await count('images')];
      database.close();
      return counts;
    });
  await expect.poll(stored).toEqual([24, 23]);
  expect(server.mostLoading).toBeGreaterThan(1);
  expect(server.mostLoading).toBeLessThanOrEqual(6);
  expect(server.saved).toEqual([]);
  // Nothing of it counts as a change made here, which would sync again
  const looks = server.looks;
  await page.waitForTimeout(3000);
  expect(server.looks).toBe(looks);
  expect(errors).toEqual([]);
});
