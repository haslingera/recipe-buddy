import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import { CollectionPickerSheet } from '@/components/recipe/CollectionPickerSheet';
import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { CookbooksPickerSheet } from '@/components/recipe/CookbooksPickerSheet';
import { RecipeView } from '@/components/recipe/RecipeView';
import { SendRecipeSheet } from '@/components/recipe/SendRecipeSheet';
import { EmptyState, haptics, HeaderActions, Menu, useCompact, SheetPresence } from '@/components/ui';
import { BookIcon, CopyIcon, MoveToFolderIcon, PencilSimpleIcon, ShareIcon, TrashIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { usePhotoUri } from '@/db/usePhotoUri';
import { useLanguage } from '@/i18n';
import { DeleteRecipeSheet } from '@/components/recipe/DeleteRecipeSheet';
import { atlasScene } from '@/lib/atlas/frame';
import { useAccount } from '@/lib/account';
import { addedByName, canEdit, type Collection, homeCollection, spaceName, useCollections, visibleCollections } from '@/lib/collections';
import { cookbooksOf, useCookbooks } from '@/lib/cookbooks';
import { useGroceries } from '@/lib/useGroceries';
import { useShownRecipe } from '@/lib/useTranslations';
import type { Recipe } from '@/types/recipe';

export default function RecipeDetailScreen() {
  const compact = useCompact();
  const { id } = useLocalSearchParams<{ id: string }>();
  const repository = useRecipeRepository();
  const { t, language } = useLanguage();
  const account = useAccount();
  const [recipe, setRecipe] = useState<Recipe | null | undefined>(undefined);
  const { collections, userId } = useCollections();
  // Moving or copying to another collection: which of the two, while its sheet is open
  const [picking, setPicking] = useState<'move' | 'copy' | null>(null);
  // The screen atlas can open it with a sheet open (see src/lib/atlas/frame.web.ts)
  const [sending, setSending] = useState(() => atlasScene('send'));
  // Which cookbooks it is in: the ticks, or a new cookbook to put it in
  const [deleting, setDeleting] = useState(() => atlasScene('delete'));
  const [filing, setFiling] = useState<'pick' | 'new' | null>(() => (atlasScene('cookbooks') ? 'pick' : null));
  const { all: allCookbooks } = useCookbooks();
  const groceries = useGroceries();
  // How many recipes each collection has here, so an empty one left behind isn't offered as a place to move to
  const [counts, setCounts] = useState<Map<string, number>>(new Map());

  const load = useCallback(() => {
    repository.get(id).then(setRecipe);
  }, [repository, id]);

  useFocusEffect(load);
  useEffect(() => repository.subscribe(load), [repository, load]);
  useEffect(() => {
    const count = () =>
      repository.list().then((list) => {
        const result = new Map<string, number>();
        for (const other of list) if (other.collectionId) result.set(other.collectionId, (result.get(other.collectionId) ?? 0) + 1);
        setCounts(result);
      });
    count();
    return repository.subscribe(count);
  }, [repository]);
  const photo = usePhotoUri(recipe?.imagePath ?? null);
  // In the app's language: what is missing of it is translated the first time it is opened so
  const { shown, state: shownState } = useShownRecipe(recipe);
  // The atlas shows a recipe being translated, and one translated, as if it was written in the other language
  const [atlasTranslation] = useState<'translating' | 'translated' | null>(() => (atlasScene('translating') ? 'translating' : atlasScene('translated') ? 'translated' : null));
  const translationState = atlasTranslation ?? shownState;

  // The person's own notes and rating are saved straight from this page, without the form
  async function saveMine(mine: { notes: string | null } | { rating: number | null }) {
    if (!recipe) return;
    const { id: _id, collectionId: _collection, addedBy: _addedBy, cookbookIds: _cookbooks, createdAt: _created, updatedAt: _updated, ...input } = recipe;
    await repository.update(recipe.id, { ...input, ...mine });
  }

  // Asked in a sheet of the app: the browser's own dialog doesn't always show on iOS Safari
  async function remove() {
    if (!recipe) return;
    await repository.remove(recipe.id);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  if (recipe === undefined) return null;
  if (recipe === null) return <EmptyState title={t('detail.missing')} />;

  // With two sets of recipes (your own kept apart from the shared ones), a recipe can move or be copied to the other.
  // One in no collection yet (not synced) is on its way into the default one.
  const home = homeCollection(collections);
  const inside = collections?.find((collection) => collection.id === (recipe.collectionId ?? home?.id)) ?? null;
  const targets = visibleCollections(collections, counts, inside?.id ?? null).filter(
    (collection) => collection.id !== inside?.id && canEdit(collection),
  );
  const only = targets.length === 1 ? targets[0] : null;
  const movable = !!inside && canEdit(inside) && targets.length > 0;
  // In a collection the account may only view, the recipe is read only: copying it out (or sending it) is all there is
  const editable = !inside || canEdit(inside);

  // Its cookbooks are those of the collection it is in
  const place = (collectionId: string | null) => collectionId ?? home?.id ?? null;
  const cookbooks = (allCookbooks ?? []).filter((cookbook) => place(cookbook.collectionId) === place(recipe.collectionId));
  const inCookbooks = cookbooksOf(recipe, cookbooks);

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

  const menu = editable || targets.length || sendable ? (
      <Menu
        label={t('detail.more')}
        closeLabel={t('common.close')}
        actions={[
          ...(editable ? [{ label: t('detail.edit'), icon: PencilSimpleIcon, onPress: () => router.push(`/recipe/edit/${recipe.id}`) }] : []),
          ...(editable ? [{ label: t('cookbooks.addTo'), icon: BookIcon, onPress: () => setFiling('pick') }] : []),
          ...(sendable ? [{ label: t('send.action'), icon: ShareIcon, onPress: () => setSending(true) }] : []),
          ...(movable
            ? [{
                label: only ? t('spaces.moveTo', { name: spaceName(only, t) }) : t('collections.move'),
                icon: MoveToFolderIcon,
                onPress: () => (only ? moveTo(only) : setPicking('move')),
              }]
            : []),
          ...(targets.length
            ? [{
                label: only ? t('spaces.copyTo', { name: spaceName(only, t) }) : t('collections.copy'),
                icon: CopyIcon,
                onPress: () => (only ? copyTo(only) : setPicking('copy')),
              }]
            : []),
          ...(editable ? [{ label: t('detail.delete'), icon: TrashIcon, onPress: () => {
            haptics.warning();
            setDeleting(true);
          }, destructive: true }] : []),
        ]}
      />
  ) : null;

  return (
    <>
      <Stack.Screen
        options={{
          // Beside the title where it is in the content; in the navigation bar on a phone
          headerRight: compact && menu ? () => <HeaderActions>{menu}</HeaderActions> : undefined,
        }}
      />
      <RecipeView
        recipe={shown ?? recipe}
        photo={photo}
        translation={
          atlasTranslation
            ? { state: atlasTranslation, from: language === 'de' ? 'en' : 'de' }
            : translationState !== 'own' && recipe.language
              ? { state: translationState, from: recipe.language }
              : null
        }
        // The ticks and servings belong to the recipe as written, so a translation arriving keeps them
        version={JSON.stringify({ ...recipe, notes: null, rating: null, cookbookIds: null, updatedAt: null, language: null, translations: null })}
        mine={{ editable, onSave: saveMine }}
        titleAction={compact ? undefined : menu}
        tabBar
        groceries={{ items: groceries.items ?? [], onAdd: groceries.add }}
        addedBy={addedByName(recipe, collections, userId)}
        cookbooks={inCookbooks.map((cookbook) => ({
          id: cookbook.id,
          name: cookbook.name,
          onPress: () => router.push(`/cookbook/${cookbook.id}`),
        }))}
      />
      <SheetPresence>
        {filing === 'pick' ? (
          <CookbooksPickerSheet
            cookbooks={cookbooks}
            selected={inCookbooks.map((cookbook) => cookbook.id)}
            onChange={(ids) => repository.setCookbooks(recipe.id, ids)}
            onNew={() => setFiling('new')}
            onClose={() => setFiling((open) => (open === 'pick' ? null : open))}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {filing === 'new' ? (
          <CookbookSheet
            onSave={async (input) => {
              const id = await repository.createCookbook(input, place(recipe.collectionId));
              await repository.setCookbooks(recipe.id, [...inCookbooks.map((cookbook) => cookbook.id), id]);
            }}
            onClose={() => setFiling('pick')}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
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
      </SheetPresence>
      <SheetPresence>
        {deleting ? <DeleteRecipeSheet title={recipe.title} onDelete={remove} onClose={() => setDeleting(false)} /> : null}
      </SheetPresence>
      <SheetPresence>
        {sending && account.status === 'signedIn' ? (
          <SendRecipeSheet userId={account.userId} recipe={recipe} onClose={() => setSending(false)} />
        ) : null}
      </SheetPresence>
    </>
  );
}
