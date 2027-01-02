import * as Crypto from 'expo-crypto';
import { Platform } from 'react-native';

import type { RecipeRepository } from '@/db/repository';
import type { Recipe, RecipeInput } from '@/types/recipe';

import { supabase } from './supabase';
import { fetchMissingPhoto, photoToUpload } from './uploadPhoto';

// Sending one recipe as a link (phase 7, part 3). The link opens a copy of the recipe as it was when sent, with its photo,
// for anyone who has it, signed in or not, and they can save a copy of their own. Later changes to the recipe don't
// reach it, and the sender's notes and rating never go along. Server side: supabase/migrations/20261208120000_sent_recipes.sql.

export type SendProblem = 'offline' | 'failed' | 'limit' | 'nameMissing';

/** A recipe someone sent, as its link shows it. */
export type SentRecipe = { senderName: string; recipe: Recipe; photo: string | null };

/** The photos of sent recipes are public: the link's page shows them to anyone. */
const bucket = 'sent';

/** Where links point: this web version, or (iOS and Android) the production web version, which opens them. */
const productionOrigin = 'https://recipe-buddy.expo.app';

export function sentLink(token: string): string {
  const origin = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : productionOrigin;
  return `${origin}/sent/${token}`;
}

type Failure = { message?: string; name?: string } | null | undefined;

function problemOf(error: Failure): SendProblem {
  const { message = '', name = '' } = error ?? {};
  if (message.includes('send_limit')) return 'limit';
  if (message.includes('name_missing')) return 'nameMissing';
  if (/fetch|network|load failed/i.test(`${message} ${name}`) || name === 'StorageUnknownError') return 'offline';
  console.warn('Sending a recipe failed', message);
  return 'failed';
}

/** What a link holds: the recipe without the sender's own notes and rating, and without where it is kept. */
type SentData = Omit<RecipeInput, 'notes' | 'rating' | 'imagePath'>;

/** Makes the link to a copy of the recipe as it is now. The account needs a name, as the link says who sent it. */
export async function sendRecipe(
  repository: RecipeRepository,
  recipe: Recipe,
): Promise<{ link: string; problem: null } | { link: null; problem: SendProblem }> {
  try {
    // The photo gets a copy of its own, so the link keeps it when the recipe's photo changes or goes
    let imagePath: string | null = null;
    // One this device is missing comes from the account first. If that fails, so does sending: never a link quietly
    // without the photo
    if (recipe.imagePath) await fetchMissingPhoto(repository.sync, recipe.imagePath);
    const bytes = recipe.imagePath ? await photoToUpload(repository.sync, recipe.imagePath) : null;
    if (bytes) {
      imagePath = `${Crypto.randomUUID()}.jpg`;
      const { error } = await supabase().storage.from(bucket).upload(imagePath, bytes, { contentType: 'image/jpeg' });
      if (error) return { link: null, problem: problemOf(error) };
    }
    const data: SentData = {
      title: recipe.title,
      description: recipe.description,
      servings: recipe.servings,
      prepTime: recipe.prepTime,
      cookTime: recipe.cookTime,
      ingredients: recipe.ingredients,
      steps: recipe.steps,
      sourceNote: recipe.sourceNote,
      sourceUrl: recipe.sourceUrl,
      tags: recipe.tags,
      language: recipe.language,
      // Along with it, so the recipe opens in the reader's language when it was already translated
      translations: recipe.translations,
      // So the reader sees the same figures without asking for them again
      nutrition: recipe.nutrition,
    };
    const { data: token, error } = await supabase().rpc('send_recipe', { p_data: data, p_image_path: imagePath });
    if (error) {
      if (imagePath) await supabase().storage.from(bucket).remove([imagePath]).catch(() => undefined);
      return { link: null, problem: problemOf(error) };
    }
    return { link: sentLink(token as string), problem: null };
  } catch (error) {
    return { link: null, problem: problemOf(error as Error) };
  }
}

type SentRow = {
  sender_name: string;
  data: Partial<SentData> | null;
  image_path: string | null;
  created_at: string;
  stopped: boolean;
};

/** What a link opens: the recipe, nothing (no such link), or who sent it once they have stopped it. */
export type SentAnswer =
  | { sent: SentRecipe | null; stoppedBy: null; problem: null }
  | { sent: null; stoppedBy: string; problem: null }
  | { sent: null; stoppedBy: null; problem: 'offline' | 'failed' };

/** The recipe a link opens. Works signed out too. */
export async function readSentRecipe(token: string): Promise<SentAnswer> {
  try {
    const { data, error } = await supabase().rpc('sent_recipe', { p_token: token });
    if (error) {
      const problem = problemOf(error);
      return { sent: null, stoppedBy: null, problem: problem === 'offline' ? 'offline' : 'failed' };
    }
    const row = (data as SentRow[] | null)?.[0];
    if (!row) return { sent: null, stoppedBy: null, problem: null };
    if (row.stopped) return { sent: null, stoppedBy: row.sender_name, problem: null };
    const stored = row.data ?? {};
    const recipe: Recipe = {
      id: token,
      title: stored.title ?? '',
      description: stored.description ?? null,
      servings: stored.servings ?? null,
      prepTime: stored.prepTime ?? null,
      cookTime: stored.cookTime ?? null,
      ingredients: stored.ingredients ?? [],
      steps: stored.steps ?? [],
      imagePath: row.image_path,
      sourceNote: stored.sourceNote ?? null,
      sourceUrl: stored.sourceUrl ?? null,
      tags: stored.tags ?? [],
      notes: null,
      rating: null,
      collectionId: null,
      addedBy: null,
      cookbookIds: [],
      language: stored.language ?? null,
      translations: stored.translations ?? {},
      nutrition: stored.nutrition ?? null,
      createdAt: row.created_at,
      updatedAt: row.created_at,
    };
    const photo = row.image_path ? supabase().storage.from(bucket).getPublicUrl(row.image_path).data.publicUrl : null;
    return { sent: { senderName: row.sender_name, recipe, photo }, stoppedBy: null, problem: null };
  } catch (error) {
    const problem = problemOf(error as Error);
    return { sent: null, stoppedBy: null, problem: problem === 'offline' ? 'offline' : 'failed' };
  }
}

/** How long to wait before each further try at a sent recipe's photo. */
const photoRetries = [400, 1200];

/** The photo of a sent recipe, asked for again when the connection stumbles; null if it can't be had. */
async function sentPhotoBytes(url: string): Promise<Uint8Array | null> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) return new Uint8Array(await response.arrayBuffer());
      console.warn('The photo of a sent recipe could not be loaded', response.status);
    } catch (error) {
      console.warn('The photo of a sent recipe could not be loaded', error);
    }
    if (attempt >= photoRetries.length) return null;
    await new Promise((resolve) => setTimeout(resolve, photoRetries[attempt]));
  }
}

/**
 * Saves a copy of a sent recipe on this device, in a collection (null while signed out), with a copy of its photo.
 * A recipe with no source of its own says who sent it. Answers the new recipe's id.
 */
export async function saveSentRecipe(
  repository: RecipeRepository,
  sent: SentRecipe,
  collectionId: string | null,
  fromSender: string | null,
): Promise<string> {
  let imagePath: string | null = null;
  const bytes = sent.photo ? await sentPhotoBytes(sent.photo) : null;
  if (bytes) {
    imagePath = `${Crypto.randomUUID()}.jpg`;
    await repository.sync.storePhoto(imagePath, bytes);
  }
  const { id: _id, collectionId: _collection, addedBy: _addedBy, createdAt: _created, updatedAt: _updated, ...input } = sent.recipe;
  const hasSource = !!(input.sourceNote || input.sourceUrl);
  return repository.create({ ...input, imagePath, sourceNote: hasSource ? input.sourceNote : fromSender }, collectionId);
}

/** A recipe the account sent, as the list of sent recipes shows it. */
export type SentLink = {
  id: string;
  /** The link's code, to share it again; missing for links made before codes were kept, and for stopped ones. */
  link: string | null;
  title: string;
  /** Where its photo loads from, if it has one. */
  photo: string | null;
  sentAt: string;
  /** Set once the sender stopped it: it opens nothing any more. */
  stoppedAt: string | null;
};

type LinkRow = {
  id: string;
  token: string | null;
  title: string | null;
  image_path: string | null;
  created_at: string;
  stopped_at: string | null;
};

/** The account's sent recipes, newest first (a stopped one stays for 30 days). */
export async function mySentLinks(): Promise<{ links: SentLink[]; problem: null } | { links: null; problem: SendProblem }> {
  try {
    const { data, error } = await supabase().rpc('my_sent_recipes');
    if (error) return { links: null, problem: problemOf(error) };
    const links = ((data ?? []) as LinkRow[]).map((row) => ({
      id: row.id,
      link: row.token ? sentLink(row.token) : null,
      title: row.title ?? '',
      photo: row.image_path ? supabase().storage.from(bucket).getPublicUrl(row.image_path).data.publicUrl : null,
      sentAt: row.created_at,
      stoppedAt: row.stopped_at,
    }));
    return { links, problem: null };
  } catch (error) {
    return { links: null, problem: problemOf(error as Error) };
  }
}

/** Stops a link: the recipe and its photo are removed from the server, and the link opens nothing any more. */
export async function stopSentLink(id: string): Promise<SendProblem | null> {
  try {
    const { data, error } = await supabase().rpc('stop_sent_recipe', { p_id: id });
    if (error) return problemOf(error);
    // The photo is the bucket's to remove; one that stays behind is only an unlisted file nobody has the name of
    if (typeof data === 'string') await supabase().storage.from(bucket).remove([data]).catch(() => undefined);
    return null;
  } catch (error) {
    return problemOf(error as Error);
  }
}

/** The photos of the account's sent recipes, removed before the account is deleted (the links go with it). */
export async function removeSentPhotos(): Promise<void> {
  const { data, error } = await supabase().rpc('my_sent_photos');
  if (error) throw error;
  const photos = ((data ?? []) as { image_path: string }[]).map((row) => row.image_path);
  for (let start = 0; start < photos.length; start += 500) {
    const { error: removeError } = await supabase().storage.from(bucket).remove(photos.slice(start, start + 500));
    if (removeError) throw removeError;
  }
}
