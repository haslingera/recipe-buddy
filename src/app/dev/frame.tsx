import { Redirect, router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { Screen, Text } from '@/components/ui';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { atlasParam } from '@/lib/atlas/frame';
import { ensureFixtures, importedRecipe, type AtlasData, type FixtureIds } from '@/lib/atlas/fixtures';
import { findState } from '@/lib/atlas/screens';
import { showDevTools } from '@/lib/devTools';
import { setPendingImport, type Fills } from '@/lib/linkImport';
import { setPendingPhotos } from '@/lib/photoImport';
import { samplePhoto } from '@/lib/samplePhoto';
import type { RecipeInput } from '@/types/recipe';
import { signsInByItself, testLoginKey, testProfile } from '@/lib/testProfile';

/** The longest the frame waits for its test user to be signed in before it shows the screen anyway. */
const signInWait = 25000;

/** Runs `work` for one frame of a profile at a time, so frames side by side don't fill the same profile twice. */
async function oneAtATime<T>(name: string, work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? (navigator as Navigator & { locks?: LockManager }).locks : undefined;
  return locks ? locks.request(name, work) : work();
}

async function until<T>(check: () => Promise<T | null>, wait: number): Promise<T | null> {
  const end = Date.now() + wait;
  for (;;) {
    const found = await check();
    if (found || Date.now() > end) return found;
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
}

/**
 * Where a frame of the screen atlas (/dev/screens) starts: it waits for the frame's test user (where it signs in),
 * fills the profile with made-up recipes, prepares what the state needs (an imported draft, photos to read) and then
 * moves on to the screen. Nobody else lands here.
 */
export default function AtlasFrameScreen() {
  const { t, language } = useLanguage();
  const repository = useRecipeRepository();
  const account = useAccount();
  const profile = testProfile();
  const [waitedEnough, setWaitedEnough] = useState(false);
  const started = useRef(false);

  // Where test login is on (the atlas says so), the frame shows the app signed in, so it waits for that
  const wantsSignIn = !!profile && signsInByItself(profile) && atlasParam('login') === '1';
  const ready = account.status !== 'unknown' && (!wantsSignIn || account.status === 'signedIn' || waitedEnough);

  useEffect(() => {
    if (!wantsSignIn) return;
    const timer = setTimeout(() => setWaitedEnough(true), signInWait);
    return () => clearTimeout(timer);
  }, [wantsSignIn]);

  useEffect(() => {
    if (!showDevTools || !ready || started.current) return;
    started.current = true;
    const found = findState(atlasParam('screen') ?? '', atlasParam('state') ?? '');
    const state = found?.state;
    const data = (atlasParam('data') ?? 'some') as AtlasData;
    // Lena's and Max's recipes come from the test world; every other profile has the made-up ones
    const world = profile === 'lena' || profile === 'max';

    (async () => {
      let ids: FixtureIds = { recipes: {}, cookbooks: {} };
      if (!world) ids = await oneAtATime(`atlas.${profile}`, () => ensureFixtures(repository, data, language));
      const first = async (kind: string) => {
        if (kind === 'recipe') return until(async () => (await repository.list())[0]?.id ?? null, 10000);
        return (await repository.listCookbooks())[0]?.id ?? null;
      };
      // Without a state, the page the dev panel shows (src/app/dev/inspect.tsx), unless it is one recipe or cookbook,
      // which the made-up recipes don't have
      const to = atlasParam('to');
      let path = state?.path ?? (to && !/^\/(recipe\/(?!new)|cookbook\/)/.test(to) ? to : '/');
      for (const match of path.matchAll(/\{(recipe|cookbook):(\w+)\}/g)) {
        const [placeholder, kind, name] = match;
        const id = world ? await first(kind) : (kind === 'recipe' ? ids.recipes : ids.cookbooks)[name];
        path = path.replace(placeholder, id ?? 'gone');
      }
      if (state?.draft !== undefined) {
        const recipe = importedRecipe(language);
        setPendingImport(
          state.draft === 'link' || state.draft === 'filled'
            ? { recipe, photo: await samplePhoto(), fills: state.draft === 'filled' ? sampleFills(recipe) : null }
            : state.draft === 'text' || state.draft === 'pdf'
              ? { recipe: { ...recipe, sourceNote: null, sourceUrl: null }, photo: null, [state.draft]: true }
              : { recipe: { ...recipe, sourceNote: null, sourceUrl: null }, photo: await samplePhoto(), photos: state.draft },
        );
      }
      if (state?.photos || state?.pdfs)
        setPendingPhotos([
          ...(await Promise.all(Array.from({ length: state.photos ?? 0 }, () => samplePhoto()))),
          // A PDF shows only its name, so it needs no file; a long one, as most are, to show its two lines
          ...Array.from({ length: state.pdfs ?? 0 }, () => ({
            uri: '',
            pdf: { name: language === 'de' ? 'Omas Linsensuppe mit Speck und Essig.pdf' : "Grandma's lentil soup with bacon and vinegar.pdf", size: 0 },
          })),
        ]);

      // A server route (the test invite) is not a screen the router knows
      if (path.startsWith('/test-invite')) window.location.replace(testLoginKey() ? `${path}&key=${encodeURIComponent(testLoginKey() as string)}` : path);
      else router.replace(path as never);
    })();
  }, [ready, profile, repository, language]);

  if (!showDevTools) return <Redirect href="/" />;
  return (
    <Screen>
      <Text variant="hint">{t('atlas.preparing')}</Text>
    </Screen>
  );
}

/** What RecipeBuddy could have filled in on the made-up import: the description, the times, an ingredient and an amount. */
function sampleFills(recipe: RecipeInput): Fills {
  const [first, , third] = recipe.ingredients;
  return {
    description: recipe.description ?? undefined,
    prepTime: recipe.prepTime ?? undefined,
    cookTime: recipe.cookTime ?? undefined,
    added: third ? [{ index: 2, ingredient: third, links: [] }] : [],
    amounts: first ? [{ filled: first, was: { ...first, amount: null, amountMax: undefined } }] : [],
  };
}
