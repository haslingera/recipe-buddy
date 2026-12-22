import { Redirect, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Platform } from 'react-native';

import { EmptyState, Screen } from '@/components/ui';
import { ChefHatDrawing } from '@/components/ui/drawings';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { useCollections } from '@/lib/collections';
import { finishExtensionJob, pendingExtensionJob, type ExtensionJob } from '@/lib/extensionHandoff';
import { useKnobs } from '@/lib/knobs';
import { jobDone, jobFailed, jobLeft, jobSaved, takeJobPage } from '@/lib/extensionJob';
import { importPhoto } from '@/lib/importPhoto';
import { importedRecipe, requestImport } from '@/lib/linkImport';
import { useSync } from '@/lib/sync';
import { allTags } from '@/lib/tags';
import { markUnchecked } from '@/lib/uncheckedRecipes';

/**
 * Where the browser extension saves a recipe without the review form (docs/features/browser-extension.md): it opens
 * this page in a tab behind the one being read, and closes it once the recipe is saved and on the account. So hardly
 * anyone sees it; opened without the extension it leads to the recipes.
 */
export default function ExtensionSaveScreen() {
  const { t } = useLanguage();
  const trail = usePageTrail(t('extension.pageTitle'));
  const repository = useRecipeRepository();
  const account = useAccount();
  const { newRecipeCollection } = useCollections();
  const { syncNow } = useSync();
  const [job] = useState(pendingExtensionJob);
  // The screen atlas shows it without a job
  const knobs = useKnobs('extensionSave');
  const shown = job !== null || knobs.page === 'saving';
  const started = useRef(false);

  const save = useEffectEvent(async (task: ExtensionJob) => {
    const page = await takeJobPage(task);
    if (!page) {
      router.replace('/');
      return;
    }
    const signedIn = account.status === 'signedIn';
    try {
      const result = await requestImport(page.url, allTags(await repository.list()), { html: page.page, finalUrl: page.url });
      if ('error' in result) {
        await jobFailed(task, result.error === 'offline' || result.error === 'limit' ? result.error : 'failed');
        return;
      }
      const { recipe } = importedRecipe(result.draft, result.sourceUrl);
      const title = recipe.title.trim();
      if (!title) {
        await jobFailed(task, 'failed');
        return;
      }
      const photo = result.draft.imageUrl ? await importPhoto(result.draft.imageUrl) : null;
      const imagePath = photo ? await repository.savePhoto(photo) : null;
      const id = await repository.create({ ...recipe, title, imagePath }, newRecipeCollection?.id ?? null);
      markUnchecked(id);
      await jobSaved(task, id, signedIn);
    } catch (error) {
      console.warn('Saving for the extension failed', error);
      await jobFailed(task, 'failed');
      return;
    }
    // Up to the account before the tab goes, or it would wait there until the app is next opened. If that fails, it does
    if (signedIn) await syncNow().catch(() => {});
    await jobDone(task);
  });

  // The import counts for the account, so its session has to be read first
  const ready = account.status !== 'unknown';
  useEffect(() => {
    if (!job || !ready || started.current) return;
    started.current = true;
    finishExtensionJob();
    void save(job);
  }, [job, ready]);

  // The extension closes this tab when the work is done, but never one the person went on to use
  useFocusEffect(
    useCallback(() => {
      if (!job || Platform.OS !== 'web') return;
      // Before the browser cancels the import, which would then be reported as failed and close the tab
      const closing = () => void jobLeft(job, true);
      window.addEventListener('beforeunload', closing);
      return () => {
        window.removeEventListener('beforeunload', closing);
        void jobLeft(job, false);
      };
    }, [job]),
  );

  if (!shown) return <Redirect href="/" />;
  return (
    <Screen header={{ steps: trail }}>
      <EmptyState drawing={ChefHatDrawing} title={t('extension.pageTitle')} text={t('extension.pageText')} />
    </Screen>
  );
}
