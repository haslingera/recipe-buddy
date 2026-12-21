import { Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, CheckRow, ListGroup, ListRow, PageHeader, Screen, Text, TextLink } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { useRecipeRepository } from '@/db';
import { openInTabs } from '@/components/navigation/openInTabs';
import { useLanguage } from '@/i18n';
import { homeCollection, namesLine, showCollection, useCollections } from '@/lib/collections';
import { useSync } from '@/lib/sync';
import { labelGap } from '@/theme';
import type { Cookbook, Recipe } from '@/types/recipe';

type Way = 'all' | 'choose' | 'apart';

/** Titles compared without case, accents or spacing, to find a recipe that looks like one the others have. */
const sameTitle = (title: string) =>
  title
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * After joining someone's recipes with recipes of your own: add them all (with your cookbooks, leaving out the ones
 * that look like theirs), choose which, or keep them apart as a second set to switch to.
 */
export default function JoinScreen() {
  const { collection: sharedId } = useLocalSearchParams<{ collection: string }>();
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('spaces.joinTitle'));
  const repository = useRecipeRepository();
  const { syncNow } = useSync();
  const { userId, collections } = useCollections();
  const shared = collections?.find((collection) => collection.id === sharedId) ?? null;
  const home = homeCollection(collections);
  const [data, setData] = useState<{ own: Recipe[]; theirs: Recipe[]; cookbooks: Cookbook[] } | null>(null);
  const [way, setWay] = useState<Way>('all');
  const [step, setStep] = useState<'ask' | 'choose'>('ask');
  const [chosen, setChosen] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  // The shared recipes first come down, so the look-alikes and their cookbooks are known
  useEffect(() => {
    let current = true;
    syncNow().then(async () => {
      const [recipes, cookbooks] = await Promise.all([repository.list(), repository.listCookbooks()]);
      if (!current) return;
      setData({
        own: recipes.filter((recipe) => recipe.collectionId !== sharedId),
        theirs: recipes.filter((recipe) => recipe.collectionId === sharedId),
        cookbooks,
      });
    });
    return () => {
      current = false;
    };
  }, [repository, syncNow, sharedId]);

  const lookAlikes = useMemo(() => {
    if (!data) return new Set<string>();
    const theirs = new Set(data.theirs.map((recipe) => sameTitle(recipe.title)));
    return new Set(data.own.filter((recipe) => theirs.has(sameTitle(recipe.title))).map((recipe) => recipe.id));
  }, [data]);

  const done = useCallback(() => {
    if (userId && sharedId) showCollection(userId, sharedId);
    syncNow();
    openInTabs('/');
  }, [userId, sharedId, syncNow]);

  // Nothing of your own after all (it was all synced into the shared ones): nothing to ask
  useEffect(() => {
    if (data && !data.own.length) done();
  }, [data, done]);

  if (!sharedId || !userId) return null;
  const others = shared ? namesLine(shared.others, t) : '';

  if (!data) {
    return (
      <Screen header={{ steps: trail }}>
        <Stack.Screen options={{ title: t('spaces.joinTitle') }} />
        <Text variant="hint">{t('spaces.joinLoading')}</Text>
      </Screen>
    );
  }
  if (!data.own.length) return null;

  const place = (collectionId: string | null) => collectionId ?? home?.id ?? null;
  const ownCookbooks = data.cookbooks.filter((cookbook) => place(cookbook.collectionId) !== sharedId);
  const theirCookbooks = data.cookbooks.filter((cookbook) => place(cookbook.collectionId) === sharedId);
  const ticked = chosen ?? data.own.filter((recipe) => !lookAlikes.has(recipe.id)).map((recipe) => recipe.id);

  /** Moves the chosen recipes into the shared ones, their cookbooks along (combined with theirs of the same name). */
  async function add(ids: string[], everything: boolean) {
    if (!data || busy) return;
    setBusy(true);
    const chosenRecipes = data.own.filter((recipe) => ids.includes(recipe.id));
    const used = new Set(chosenRecipes.flatMap((recipe) => recipe.cookbookIds));
    const targets = new Map<string, string>();
    for (const cookbook of ownCookbooks) {
      if (!everything && !used.has(cookbook.id)) continue;
      const same = theirCookbooks.find((other) => other.name.toLowerCase() === cookbook.name.toLowerCase());
      targets.set(
        cookbook.id,
        same?.id ?? (await repository.createCookbook({ name: cookbook.name, description: cookbook.description }, sharedId)),
      );
    }
    for (const recipe of chosenRecipes) {
      await repository.move(recipe.id, sharedId);
      const cookbookIds = recipe.cookbookIds.map((id) => targets.get(id)).filter((id): id is string => !!id);
      if (cookbookIds.length) await repository.setCookbooks(recipe.id, cookbookIds);
    }
    if (everything) {
      // The look-alikes are left out: theirs is kept
      for (const recipe of data.own) if (!ids.includes(recipe.id)) await repository.remove(recipe.id);
    }
    // A cookbook of your own that has nothing left here went along
    const left = new Set(data.own.filter((recipe) => !ids.includes(recipe.id)).flatMap((recipe) => recipe.cookbookIds));
    for (const cookbook of ownCookbooks) {
      if (targets.has(cookbook.id) && (everything || !left.has(cookbook.id))) await repository.removeCookbook(cookbook.id, false);
    }
    setBusy(false);
    done();
  }

  if (step === 'choose') {
    const allTicked = ticked.length === data.own.length;
    return (
      <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('spaces.chooseTitle')} />}>
        <Stack.Screen options={{ title: t('spaces.chooseTitle') }} />
        <Text variant="hint">
          {t('spaces.chosenOf', { count: ticked.length, total: data.own.length })} ·{' '}
          <TextLink
            label={allTicked ? t('spaces.selectNone') : t('spaces.selectAll')}
            onPress={() => setChosen(allTicked ? [] : data.own.map((recipe) => recipe.id))}
          />
        </Text>
        <View>
          {data.own.map((recipe) => (
            <CheckRow
              key={recipe.id}
              label={recipe.title}
              hint={lookAlikes.has(recipe.id) ? t('spaces.lookAlike') : null}
              checked={ticked.includes(recipe.id)}
              done={false}
              onChange={(on) => setChosen(on ? [...ticked, recipe.id] : ticked.filter((id) => id !== recipe.id))}
            />
          ))}
        </View>
        <Button
          label={ticked.length === 1 ? t('spaces.addOne') : t('spaces.addMany', { count: ticked.length })}
          busy={busy}
          disabled={!ticked.length}
          onPress={() => add(ticked, false)}
        />
      </Screen>
    );
  }

  const count = data.own.length;
  const ownBooks = ownCookbooks.length;
  return (
    <Screen
      header={{ steps: trail }}
      // The question on the frame, as a page's title
      above={<PageHeader introduced title={count === 1 ? t('spaces.addYoursOne') : t('spaces.addYours', { count })} />}
    >
      <Stack.Screen options={{ title: t('spaces.joinTitle') }} />
      <View style={styles.heading}>
        <Text>
          {ownBooks === 1
            ? t('spaces.addYoursTextBookOne', { names: others })
            : ownBooks
              ? t('spaces.addYoursTextBooks', { names: others, count: ownBooks })
              : t('spaces.addYoursText', { names: others })}
        </Text>
      </View>
      <ListGroup accessibilityRole="radiogroup">
        <ListRow
          title={t('spaces.addAll')}
          description={
            lookAlikes.size === 1
              ? t('spaces.addAllHintOne')
              : lookAlikes.size
                ? t('spaces.addAllHintMany', { count: lookAlikes.size })
                : t('spaces.addAllHint')
          }
          accessory="radio"
          selected={way === 'all'}
          onPress={() => setWay('all')}
        />
        <ListRow title={t('spaces.chooseWhich')} description={t('spaces.chooseWhichHint')} accessory="radio" selected={way === 'choose'} onPress={() => setWay('choose')} />
        <ListRow title={t('spaces.keepApart')} description={t('spaces.keepApartHint')} accessory="radio" selected={way === 'apart'} onPress={() => setWay('apart')} />
      </ListGroup>
      <Button
        label={t('spaces.continue')}
        busy={busy}
        onPress={() => {
          if (way === 'all') add(data.own.filter((recipe) => !lookAlikes.has(recipe.id)).map((recipe) => recipe.id), true);
          else if (way === 'choose') setStep('choose');
          else done();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
});
