import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { RecipeForm } from '@/components/recipe/RecipeForm';
import { Notice } from '@/components/ui';
import { CameraIcon, LinkIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { spaceName, useCollections } from '@/lib/collections';
import { takePendingCookbook } from '@/lib/cookbooks';
import { clearPendingImport, readPendingImport } from '@/lib/linkImport';
import { shortSource } from '@/lib/source';

export default function NewRecipeScreen() {
  const repository = useRecipeRepository();
  const { t } = useLanguage();
  const { collections, choice, newRecipeCollection } = useCollections();
  // Opened from the link or photo import: the imported recipe is the draft, to check before it is saved
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [imported] = useState(() => (from === 'import' || from === 'photo' ? readPendingImport() : null));
  useEffect(() => clearPendingImport, []);

  return (
    <RecipeForm
      heading={t('form.newTitle')}
      submitLabel={t('form.save')}
      // Where it goes, when the overview didn't show that collection (all of them, or one only to view)
      submitHint={
        newRecipeCollection && collections && collections.length > 1 && choice?.collection.id !== newRecipeCollection.id
          ? t('collections.savedIn', { name: spaceName(newRecipeCollection, t) })
          : undefined
      }
      initial={imported?.recipe}
      initialPhoto={imported?.photo}
      notice={
        imported?.photos ? (
          <Notice
            icon={CameraIcon}
            title={imported.photos > 1 ? t('importPhoto.importedMany', { count: imported.photos }) : t('importPhoto.importedOne')}
            text={t('importPhoto.importedHint')}
          />
        ) : imported ? (
          <Notice
            icon={LinkIcon}
            title={t('importLink.importedFrom', { site: shortSource(imported.recipe.sourceNote) ?? '' })}
            text={t('importLink.importedHint')}
          />
        ) : null
      }
      onSubmit={async (input) => {
        const id = await repository.create(input, newRecipeCollection?.id ?? null);
        // Started from a cookbook's page: it goes into that cookbook
        const cookbook = takePendingCookbook();
        if (cookbook) await repository.setCookbooks(id, [cookbook]);
        router.replace(`/recipe/${id}`);
      }}
    />
  );
}
