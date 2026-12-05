import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';

import { CookbookSheet } from '@/components/recipe/CookbookSheet';
import { Appear, Card, EmptyState, MediaRow, PageHeader, PhotoCollage, RowList, Screen, useScreenVisit } from '@/components/ui';
import { BookIcon, PlusIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useCookbooks } from '@/lib/cookbooks';
import type { Cookbook, Recipe } from '@/types/recipe';

/** Every cookbook (of the collection shown), alphabetical, each with a cover made from its recipes' photos. */
export default function CookbooksScreen() {
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const visit = useScreenVisit();
  const { cookbooks, collectionId } = useCookbooks();
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const load = () => {
      repository.list().then(setRecipes);
    };
    load();
    return repository.subscribe(load);
  }, [repository]);

  const inside = useMemo(() => {
    const result = new Map<string, Recipe[]>();
    for (const recipe of recipes) {
      for (const id of recipe.cookbookIds) result.set(id, [...(result.get(id) ?? []), recipe]);
    }
    return result;
  }, [recipes]);

  const create = async (input: Parameters<typeof repository.createCookbook>[0]) => {
    const id = await repository.createCookbook(input, collectionId);
    router.push(`/cookbook/${id}`);
  };

  return (
    // While there are none, the button in the empty state takes over
    <Screen floating="bar" action={{ label: t('cookbooks.add'), onPress: () => setCreating(true) }}>
      <PageHeader title={t('cookbooks.title')} />
      {cookbooks?.length ? (
        <RowList
          items={cookbooks}
          keyOf={(cookbook) => cookbook.id}
          replay={visit}
          renderItem={(cookbook) => <CookbookRow cookbook={cookbook} recipes={inside.get(cookbook.id) ?? []} />}
        />
      ) : cookbooks ? (
        <Appear replay={visit}>
          <Card>
            <EmptyState
              icon={BookIcon}
              title={t('cookbooks.emptyTitle')}
              text={t('cookbooks.emptyText')}
              action={{
                label: t('cookbooks.add'),
                icon: PlusIcon,
                onPress: () => setCreating(true),
              }}
              quietAction
            />
          </Card>
        </Appear>
      ) : null}
      {creating ? <CookbookSheet onSave={create} onClose={() => setCreating(false)} /> : null}
    </Screen>
  );
}

function CookbookRow({ cookbook, recipes }: { cookbook: Cookbook; recipes: Recipe[] }) {
  const { t } = useLanguage();
  const count = recipes.length === 1 ? t('cookbooks.countOne') : t('cookbooks.countMany', { count: recipes.length });
  return (
    <MediaRow
      title={cookbook.name}
      description={cookbook.description ? `${count} · ${cookbook.description}` : count}
      media={<Cover cookbook={cookbook} recipes={recipes} />}
      onPress={() => router.push(`/cookbook/${cookbook.id}`)}
    />
  );
}

/** The photos of its most recently changed recipes. */
function Cover({ cookbook, recipes }: { cookbook: Cookbook; recipes: Recipe[] }) {
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const paths = recipes
    .filter((recipe) => recipe.imagePath)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 4)
    .map((recipe) => recipe.imagePath!);
  const key = paths.join('|');
  const [sources, setSources] = useState<(string | null)[]>([]);
  useEffect(() => {
    let current = true;
    const list = key ? key.split('|') : [];
    Promise.all(list.map((path) => repository.photoUrl(path))).then((urls) => {
      if (current) setSources(urls);
    });
    return () => {
      current = false;
    };
  }, [key, repository]);
  return <PhotoCollage sources={sources} label={t('cookbooks.coverAlt', { name: cookbook.name })} />;
}
