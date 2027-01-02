// The photo of a sent recipe, from its sender to the copy someone saves, against a made-up server (nothing leaves the
// browser).
import { expect, test, type Page, type Request } from '@playwright/test';

import { collectErrors, writeRecipe } from './helpers';

const project = 'nmjrmqyjvuxtlrpmbfze';
const userId = '00000000-0000-4000-8000-000000000001';
const collectionId = '00000000-0000-4000-8000-000000000002';
const token = 'made-up-code';

type Sent = { p_data: object; p_image_path: string | null };

/** An account's server that keeps photos by bucket and name, and the one recipe sent. */
async function fakeServer(page: Page) {
  const server = { photos: new Map<string, NonNullable<ReturnType<Request['postDataBuffer']>>>(), stumbles: 0, sent: null as Sent | null };
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  await page.routeWebSocket(new RegExp(project), () => {});
  await page.context().route(`https://${project}.supabase.co/**`, async (route) => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    const json = (body: unknown, status = 200) => route.fulfill({ status, headers, json: body });
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (path.startsWith('/storage/v1/object/')) {
      const key = path.split('/').slice(-2).join('/');
      if (request.method() === 'POST') {
        server.photos.set(key, request.postDataBuffer()!);
        return json({ Key: key, Id: key });
      }
      if (request.method() === 'GET') {
        // The copy to save is asked for by the page itself, the one to look at by an img
        if (server.stumbles > 0 && request.resourceType() === 'fetch') {
          server.stumbles -= 1;
          return route.abort('connectionreset');
        }
        const photo = server.photos.get(key);
        return photo
          ? route.fulfill({ headers, contentType: 'image/jpeg', body: photo })
          : json({ statusCode: '404', error: 'not_found', message: 'Object not found' }, 400);
      }
    }
    if (path === '/rest/v1/rpc/my_collections') {
      return json([{ id: collectionId, name: null, is_default: true, role: 'owner', owner_id: userId, owner_name: 'Ann', others: [] }]);
    }
    if (path === '/rest/v1/rpc/save_recipe') return json([{ saved: true, unused_photo: null }]);
    if (path === '/rest/v1/rpc/my_name') return json('Ann');
    if (path === '/rest/v1/rpc/send_recipe') {
      server.sent = request.postDataJSON() as Sent;
      return json(token);
    }
    if (path === '/rest/v1/rpc/sent_recipe') {
      const { p_data: data, p_image_path: image } = server.sent!;
      return json([{ sender_name: 'Ann', data, image_path: image, created_at: '2026-01-01T00:00:00Z', stopped: false }]);
    }
    return json([]);
  });
  return server;
}

/** Runs `step` with the names in the browser's photo store, after giving the recipe a cover or taking it from the store. */
async function photoStore(page: Page, step: 'give' | 'forget' | 'names') {
  return page.evaluate(async (step) => {
    const database = await new Promise<IDBDatabase>((done, failed) => {
      const request = indexedDB.open('recipebuddy');
      request.onsuccess = () => done(request.result);
      request.onerror = () => failed(request.error);
    });
    const canvas = new OffscreenCanvas(400, 300);
    canvas.getContext('2d')!.fillRect(0, 0, 200, 300);
    const blob = await canvas.convertToBlob({ type: 'image/jpeg' });
    const names = await new Promise<string[]>((done, failed) => {
      const transaction = database.transaction(['recipes', 'images'], 'readwrite');
      const images = transaction.objectStore('images');
      if (step === 'forget') images.clear();
      if (step === 'give') {
        const name = `${crypto.randomUUID()}.jpg`;
        images.put({ id: name, blob });
        const recipes = transaction.objectStore('recipes');
        const all = recipes.getAll();
        all.onsuccess = () => recipes.put({ ...all.result[0], imagePath: name });
      }
      const keys = images.getAllKeys();
      transaction.oncomplete = () => done(keys.result as string[]);
      transaction.onerror = () => failed(transaction.error);
    });
    database.close();
    return names;
  }, step);
}

async function signIn(page: Page) {
  await page.evaluate(
    ({ project, userId }) => {
      const part = (value: object) => btoa(JSON.stringify(value)).replace(/=+$/, '');
      const expires = Math.floor(Date.now() / 1000) + 86_400;
      const user = { id: userId, aud: 'authenticated', email: 'ann@recipe-buddy.test', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z' };
      const jwt = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ sub: userId, exp: expires })}.c2lnbmF0dXJl`;
      const session = { access_token: jwt, refresh_token: 'made-up', token_type: 'bearer', expires_in: 86_400, expires_at: expires, user };
      localStorage.setItem(`sb-${project}-auth-token`, JSON.stringify(session));
    },
    { project, userId },
  );
}

/** A signed-in sender's recipe with a photo, on the account. */
async function recipeWithPhoto(page: Page) {
  const server = await fakeServer(page);
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  await writeRecipe(page);
  const recipe = new URL(page.url()).pathname;
  const [name] = await photoStore(page, 'give');
  await signIn(page);
  await page.goto('/settings');
  await expect.poll(() => server.photos.has(`photos/${name}`)).toBe(true);
  return { server, recipe, name };
}

async function send(page: Page) {
  await page.getByRole('button', { name: 'More actions' }).click();
  await page.getByRole('menuitem', { name: 'Send recipe' }).click();
  await page.getByRole('button', { name: /^(Copy link|Share link)$/ }).click();
}

test('a sent recipe has its photo, and so has the copy someone saves', async ({ page }) => {
  const { server, recipe, name } = await recipeWithPhoto(page);
  await page.goto(recipe);
  await send(page);
  await expect.poll(() => server.sent?.p_image_path).toMatch(/\.jpg$/);
  expect(server.photos.has(`sent/${server.sent!.p_image_path}`)).toBe(true);

  const errors = collectErrors(page);
  await page.goto(`/sent/${token}`);
  await expect(page.getByText('From Ann')).toBeVisible();
  // The connection stumbles once while the photo is copied
  server.stumbles = 1;
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page).toHaveURL(/\/recipe\/[0-9a-f-]{36}/);
  expect(server.stumbles).toBe(0);
  const stored = await photoStore(page, 'names');
  expect(stored).toHaveLength(2);
  const copy = stored.find((other) => other !== name)!;
  await expect.poll(() => server.photos.has(`photos/${copy}`)).toBe(true);
  expect(errors).toEqual([]);
});

test('a photo this device doesn’t have goes along from the account', async ({ page }) => {
  const { server, recipe, name } = await recipeWithPhoto(page);
  await photoStore(page, 'forget');
  await page.goto(recipe);
  await send(page);
  await expect.poll(() => server.sent?.p_image_path).toMatch(/\.jpg$/);
  expect(server.photos.get(`sent/${server.sent!.p_image_path}`)).toEqual(server.photos.get(`photos/${name}`));
});

test('without a connection to the photo no link is made, and one that is gone everywhere is left out', async ({ page }) => {
  const { server, recipe, name } = await recipeWithPhoto(page);
  await photoStore(page, 'forget');
  await page.goto(recipe);
  server.stumbles = 1;
  await send(page);
  await expect.poll(() => server.stumbles).toBe(0);
  await expect(page.getByText(/connection/i).first()).toBeVisible();
  expect(server.sent).toBeNull();

  server.photos.delete(`photos/${name}`);
  await page.getByRole('button', { name: /^(Copy link|Share link)$/ }).click();
  await expect.poll(() => server.sent !== null).toBe(true);
  expect(server.sent!.p_image_path).toBeNull();
});
