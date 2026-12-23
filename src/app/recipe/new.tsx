import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { RecipeForm } from '@/components/recipe/RecipeForm';
import { Notice, Toggle } from '@/components/ui';
import { CameraIcon, ChefHatFaceIcon, FileTextIcon, LinkIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { openInTabs } from '@/components/navigation/openInTabs';
import { useLanguage } from '@/i18n';
import { spaceName, useCollections } from '@/lib/collections';
import { takePendingCookbook } from '@/lib/cookbooks';
import { clearPendingImport, fillCount, readPendingImport, type Fills } from '@/lib/linkImport';
import { removeQueuedLink } from '@/lib/linkQueue';
import { shortSource } from '@/lib/source';

export default function NewRecipeScreen() {
  const repository = useRecipeRepository();
  const { t } = useLanguage();
  const { collections, choice, newRecipeCollection } = useCollections();
  // Opened from the link, text or photo import: the imported recipe is the draft, to check before it is saved
  const { from } = useLocalSearchParams<{ from?: string }>();
  const [imported] = useState(() => (from === 'import' || from === 'photo' ? readPendingImport() : null));
  useEffect(() => clearPendingImport, []);
  // Where it came from, in the note on top
  const source = imported?.photos
    ? imported.photos > 1
      ? t('importPhoto.importedMany', { count: imported.photos })
      : t('importPhoto.importedOne')
    : imported?.pdf
      ? t('importPhoto.importedPdf')
      : imported?.text
      ? t('importText.imported')
      : imported
      ? t('importLink.importedFrom', { site: shortSource(imported.recipe.sourceNote) ?? '' })
      : '';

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
      draft={imported !== null}
      fills={imported?.fills}
      // What RecipeBuddy filled in, at the very top, with the switch that takes it out and puts it back
      fillNotice={(on, onChange) => (
        <Notice
          icon={ChefHatFaceIcon}
          filled
          title={on ? fillTitle(imported?.fills, t) : t('fill.offTitle')}
          text={on ? `${fillList(imported?.fills, t)} ${t('fill.markedBelow')}\n${source}` : `${t('fill.offText', { count: imported?.fills ? fillCount(imported.fills) : 0 })}\n${source}`}
        >
          <Toggle size="small" label={t('fill.switch')} value={on} onChange={onChange} />
        </Notice>
      )}
      notice={
        imported?.photos ? (
          <Notice
            icon={CameraIcon}
            title={imported.photos > 1 ? t('importPhoto.importedMany', { count: imported.photos }) : t('importPhoto.importedOne')}
            text={t('importPhoto.importedHint')}
          />
        ) : imported?.pdf ? (
          <Notice icon={FileTextIcon} title={t('importPhoto.importedPdf')} text={t('importText.importedHint')} />
        ) : imported?.text ? (
          <Notice icon={FileTextIcon} title={t('importText.imported')} text={t('importText.importedHint')} />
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
        // A link that waited for a connection is done once its recipe is saved
        if (imported?.queued) removeQueuedLink(imported.queued);
        // Started from a cookbook's page: it goes into that cookbook
        const cookbook = takePendingCookbook();
        if (cookbook) await repository.setCookbooks(id, [cookbook]);
        openInTabs(`/recipe/${id}`);
      }}
    />
  );
}

/** "RecipeBuddy filled in 5 things". */
function fillTitle(fills: Fills | null | undefined, t: (key: string, options?: object) => string): string {
  const count = fills ? fillCount(fills) : 0;
  return count === 1 ? t('fill.titleOne') : t('fill.titleMany', { count });
}

/** What was filled in, as one line: "Description, servings, cook time and 2 ingredients a step names." */
function fillList(fills: Fills | null | undefined, t: (key: string, options?: object) => string): string {
  if (!fills) return '';
  const parts = [
    fills.title !== undefined ? t('fill.partTitle') : null,
    fills.description !== undefined ? t('fill.partDescription') : null,
    fills.servings !== undefined ? t('fill.partServings') : null,
    fills.prepTime !== undefined ? t('fill.partPrep') : null,
    fills.cookTime !== undefined ? t('fill.partCook') : null,
    fills.added.length === 1 ? t('fill.partIngredientOne') : fills.added.length ? t('fill.partIngredients', { count: fills.added.length }) : null,
    fills.amounts.length === 1 ? t('fill.partAmountOne') : fills.amounts.length ? t('fill.partAmounts', { count: fills.amounts.length }) : null,
  ].filter((part): part is string => !!part);
  const line = parts.length < 2 ? parts.join('') : `${parts.slice(0, -1).join(', ')} ${t('fill.and')} ${parts[parts.length - 1]}`;
  return `${line.charAt(0).toUpperCase()}${line.slice(1)}.`;
}
