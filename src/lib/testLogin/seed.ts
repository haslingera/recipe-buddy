// The starting world of the test users Lena and Max, made when either signs in through test login (server only). It
// is made by calling the app's own functions as the two users (no table is written to directly), and only what is
// missing is added: signing in again never undoes what was changed since (a collection that was deleted comes back).
//
//   Lena  owns "My recipes" (Pancakes), "Our kitchen" (shared with Max, who can edit) and "Weekend baking"
//         (only her; /test-invite opens its "can view" link as a third test user, who joins it)
//   Max   owns "My recipes" (Chili) and "Grill nights", which Lena can only view
//
// So both people and every role are there from the start. A third test user (?testProfile=anna) starts empty.
import { supabasePublishableKey, supabaseUrl } from '../supabaseConfig';
import { sessionFor, type Session } from './admin';

const id = (n: number) => `5eed0000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const ids = { kitchen: id(1), baking: id(2), grill: id(3) };

type Ingredient = [number | null, string, string];
function recipe(title: string, description: string, tags: string[], ingredients: Ingredient[], steps: string[]) {
  const list = ingredients.map(([amount, unit, name], index) => ({ id: `i${index + 1}`, amount, unit, name }));
  return {
    title,
    description,
    servings: 4,
    prepTime: 15,
    cookTime: 30,
    ingredients: list,
    steps: steps.map((text) => ({ text })),
    sourceNote: 'Test data',
    sourceUrl: null,
    tags,
    notes: null,
    rating: null,
  };
}

const recipes = {
  pancakes: recipe('Pancakes', 'Fluffy, with butter and syrup.', ['breakfast'], [[250, 'g', 'flour'], [2, '', 'eggs'], [300, 'ml', 'milk'], [1, 'tbsp', 'sugar']], ['Whisk everything into a smooth batter.', 'Fry small rounds in a hot pan until golden on both sides.']),
  chili: recipe('Chili', 'Slow and smoky.', ['dinner'], [[500, 'g', 'minced beef'], [2, 'can', 'kidney beans'], [1, 'can', 'chopped tomatoes'], [2, 'tsp', 'chili powder']], ['Brown the beef.', 'Add everything else and simmer for an hour.']),
  chicken: recipe('Sunday roast chicken', 'One tray, little work.', ['dinner'], [[1, '', 'chicken'], [800, 'g', 'potatoes'], [3, 'tbsp', 'olive oil']], ['Rub the chicken with oil and salt.', 'Roast on top of the potatoes for 70 minutes at 200 °C.']),
  soup: recipe('Tomato soup', 'Ready in twenty minutes.', ['soup'], [[2, 'can', 'chopped tomatoes'], [1, '', 'onion'], [500, 'ml', 'vegetable stock']], ['Soften the onion.', 'Add tomatoes and stock, simmer for 15 minutes and blend.']),
  bread: recipe('Sourdough bread', 'Needs a day, not much work.', ['baking'], [[500, 'g', 'bread flour'], [350, 'ml', 'water'], [100, 'g', 'sourdough starter'], [10, 'g', 'salt']], ['Mix and rest overnight.', 'Fold, shape, and bake in a hot pot for 45 minutes.']),
  corn: recipe('Grilled corn', 'With lime and chili salt.', ['grill'], [[4, '', 'corn cobs'], [2, '', 'limes'], [1, 'tsp', 'chili salt']], ['Grill the cobs until charred in spots.', 'Rub with lime and sprinkle with chili salt.']),
};

type Row = Record<string, unknown>;

async function call<T>(session: Session, name: string, args: Row = {}): Promise<T> {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: { apikey: supabasePublishableKey, authorization: `Bearer ${session.accessToken}`, 'content-type': 'application/json' },
    body: JSON.stringify(args),
  });
  if (!response.ok) throw new Error(`${name}: ${response.status} ${(await response.text()).slice(0, 200)}`);
  const text = await response.text();
  return (text ? JSON.parse(text) : null) as T;
}

type Mine = { id: string; is_default: boolean; owner_id: string };

async function hasRecipe(session: Session, recipeId: string) {
  const response = await fetch(`${supabaseUrl}/rest/v1/recipes?id=eq.${recipeId}&select=id`, {
    headers: { apikey: supabasePublishableKey, authorization: `Bearer ${session.accessToken}` },
  });
  return response.ok && ((await response.json()) as unknown[]).length > 0;
}

const fixedTime = '2026-01-01T12:00:00.000Z';

async function addRecipe(session: Session, n: number, collection: string, data: Row) {
  if (await hasRecipe(session, id(100 + n))) return;
  await call(session, 'save_recipe', {
    p_id: id(100 + n),
    p_collection_id: collection,
    p_data: data,
    p_image_path: null,
    p_created_at: fixedTime,
    p_updated_at: fixedTime,
    p_deleted_at: null,
  });
}

/** Makes the collection `id` of `owner` if the owner doesn't have it, and says whether it did. */
async function ensureCollection(owner: Session, mine: Mine[], collection: string, name: string) {
  if (mine.some((c) => c.id === collection)) return false;
  await call(owner, 'create_collection', { p_id: collection, p_name: name });
  return true;
}

/** Lets `member` into the owner's collection through its invite link, the way the app does it. */
async function join(owner: Session, member: Session, collection: string, role: 'editor' | 'viewer') {
  const token = await call<string>(owner, 'create_invite', { p_collection: collection, p_role: role });
  await call(member, 'accept_invite', { p_token: token });
}

/** Makes the starting world as far as it is missing, and answers the two sessions. */
export async function seedTestWorld(secret: string): Promise<{ lena: Session; max: Session }> {
  const [lena, max] = await Promise.all([sessionFor('lena', secret), sessionFor('max', secret)]);
  for (const [session, name] of [[lena, 'Lena'], [max, 'Max']] as const) {
    if (!(await call<string | null>(session, 'my_name'))) await call(session, 'set_my_name', { p_name: name });
  }
  const lenaCollections = await call<Mine[]>(lena, 'my_collections');
  const maxCollections = await call<Mine[]>(max, 'my_collections');
  const home = (list: Mine[], user: Session) => list.find((c) => c.is_default && c.owner_id === user.userId)!.id;

  await addRecipe(lena, 1, home(lenaCollections, lena), recipes.pancakes);
  await addRecipe(max, 2, home(maxCollections, max), recipes.chili);

  if (await ensureCollection(lena, lenaCollections, ids.kitchen, 'Our kitchen')) {
    await join(lena, max, ids.kitchen, 'editor');
    await addRecipe(lena, 3, ids.kitchen, recipes.chicken);
    await addRecipe(max, 4, ids.kitchen, recipes.soup);
  }
  if (await ensureCollection(lena, lenaCollections, ids.baking, 'Weekend baking')) {
    await addRecipe(lena, 5, ids.baking, recipes.bread);
  }
  if (await ensureCollection(max, maxCollections, ids.grill, 'Grill nights')) {
    await join(max, lena, ids.grill, 'viewer');
    await addRecipe(max, 6, ids.grill, recipes.corn);
  }
  return { lena, max };
}

/** The open "can view" link of Lena's "Weekend baking" (made if there is none): the code to give to someone new. */
export async function bakingInviteCode(secret: string): Promise<string> {
  const { lena } = await seedTestWorld(secret);
  return call<string>(lena, 'create_invite', { p_collection: ids.baking, p_role: 'viewer' });
}
