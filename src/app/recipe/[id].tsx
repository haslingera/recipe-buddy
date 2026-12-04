import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { CollectionPickerSheet } from '@/components/recipe/CollectionPickerSheet';
import { RecipeView } from '@/components/recipe/RecipeView';
import { SendRecipeSheet } from '@/components/recipe/SendRecipeSheet';
import { EmptyState, haptics, HeaderActions, Menu } from '@/components/ui';
import { CopyIcon, MoveToFolderIcon, PencilSimpleIcon, ShareIcon, TrashIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { addedByName, canEdit, type Collection, homeCollection, useCollections } from '@/lib/collections';
import { confirmDestructive } from '@/lib/confirm';
import type { Recipe } from '@/types/recipe';

export default function RecipeDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRecipeRepository();
  const { t } = useLanguage();
  const account = useAccount();
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);
  const { collections, userId } = useCollections();
  // Moving or copying to another collection: which of the two, while its sheet is open
  const [picking, setPicking] = useState<'move' | 'copy' | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(() => {
    repository.get(id).then(setRecipe);
  }, [repository, id]);

  useFocusEffect(load);
  useEffect(() => repository.subscribe(load), [repository, load]);
  const photo = usePhotoUri(recipe?.imagePath ?? null);

  // The person's own notes and rating are saved straight from this page, without the form
  async function saveMine(mine: { notes: string | null } | { rating: number | null }) {
    if (!recipe) return;
    const { id: _id, collectionId: _collection, addedBy: _addedBy, createdAt: _created, updatedAt: _updated, ...input } = recipe;
    await repository.update(recipe.id, { ...input, ...mine });
  }

  async function remove() {
    if (!recipe) return;
    haptics.warning();
    const confirmed = await confirmDestructive({
      title: t('detail.deleteConfirmTitle'),
      message: t('detail.deleteConfirmMessage', { title: recipe.title }),
      actionLabel: t('detail.deleteConfirmAction'),
      cancelLabel: t('common.cancel'),
    });
    if (!confirmed) return;
    await repository.remove(recipe.id);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (recipe === undefined) return null;
  if (recipe === null) return <EmptyState title={t('detail.missing')} />;

  // Signed in, a recipe can move or be copied to another collection the account may add to. One in no collection
  // yet (not synced) is on its way into the default one.
  const home = homeCollection(collections);
  const inside = collections?.find((collection) => collection.id === (recipe.collectionId ?? home?.id)) ?? null;
  const targets = (collections ?? []).filter((collection) => collection.id !== inside?.id && canEdit(collection));
  const movable = !!inside && canEdit(inside) && targets.length > 0;
  // In a collection the account may only view, the recipe is read only: copying it out (or sending it) is all there is
  const editable = !inside || canEdit(inside);

  async function moveTo(collection: Collection) {
    if (!recipe) return;
    haptics.success();
    await repository.move(recipe.id, collection.id);
  }

  async function copyTo(collection: Collection) {
    if (!recipe) return;
    haptics.success();
    const copyId = await repository.copy(recipe.id, collection.id);
    if (copyId) router.push(`/recipe/${copyId}`);
  }

  // Sending a recipe as a link needs an account, as the link lives on it
  const sendable = account.status === 'signedIn';

  return (
    <>
      <Stack.Screen
        options={{
          headerRight: () => (
            <HeaderActions>
              {editable || targets.length || sendable ? (
                <Menu
                  label={t('detail.more')}
                  closeLabel={t('common.close')}
                  actions={[
                    ...(editable ? [{ label: t('detail.edit'), icon: PencilSimpleIcon, onPress: () => router.push(`/recipe/edit/${recipe.id}`) }] : []),
                    ...(sendable ? [{ label: t('send.action'), icon: ShareIcon, onPress: () => setSending(true) }] : []),
                    ...(movable ? [{ label: t('collections.move'), icon: MoveToFolderIcon, onPress: () => setPicking('move') }] : []),
                    ...(targets.length ? [{ label: t('collections.copy'), icon: CopyIcon, onPress: () => setPicking('copy') }] : []),
                    ...(editable ? [{ label: t('detail.delete'), icon: TrashIcon, onPress: remove, destructive: true }] : []),
                  ]}
                />
              ) : null}
            </HeaderActions>
          ),
        }}
      />
      <RecipeView
        recipe={recipe}
        photo={photo}
        mine={{ editable, onSave: saveMine }}
        addedBy={addedByName(recipe, collections, userId)}
      />
      {picking ? (
        <CollectionPickerSheet
          mode={picking}
          recipeTitle={recipe.title}
          from={inside}
          targets={targets}
          onPick={picking === 'move' ? moveTo : copyTo}
          onClose={() => setPicking(null)}
        />
      ) : null}
      {sending && account.status === 'signedIn' ? (
        <SendRecipeSheet userId={account.userId} recipe={recipe} onClose={() => setSending(false)} />
      ) : null}
    </>
  );
}
