import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Appear, Button, CheckRow, EmptyState, Field, FileDrop, haptics, PageHeader, ProgressBar, Screen, Text, TextLink, useCompact } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { CardsDoneDrawing } from '@/components/ui/drawings';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { useCollections } from '@/lib/collections';
import { pickRecipeFile, readDroppedFile, type PickedFile } from '@/lib/recipeFiles/files';
import { accountRecipeLimit, alreadyHere, storeFileRecipe } from '@/lib/recipeFiles/importRecipes';
import { readRecipeFile, titleOf, type FileRecipe } from '@/lib/recipeFiles/read';
import { spacing } from '@/theme';

type Stage =
  | { name: 'choose'; reading: boolean; unreadable: boolean }
  | { name: 'pick'; found: FileRecipe[]; here: Set<number>; chosen: Set<number> }
  | { name: 'importing'; done: number; total: number }
  | { name: 'done'; imported: number; failed: number };

// A long list shows this many rows until asked for all of them
const firstRows = 100;

/**
 * Importing a file of recipes (Settings › Import recipes): choose or drop the file, tick what comes over (all but what is
 * here already), then they are stored one after another with their photos. Nothing is stored before "Import".
 */
export default function ImportRecipesScreen() {
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('recipeFiles.title'));
  const compact = useCompact();
  const repository = useRecipeRepository();
  const account = useAccount();
  // Imported recipes go where a new recipe would: the collection shown, or the default one
  const { newRecipeCollection } = useCollections();
  const [stage, setStage] = useState<Stage>({ name: 'choose', reading: false, unreadable: false });
  const [showAll, setShowAll] = useState(false);
  const [existing, setExisting] = useState(0);
  // Leaving the page stops the import after the recipe it is on
  const left = useRef(false);
  useEffect(
    () => () => {
      left.current = true;
    },
    [],
  );

  async function read(file: Promise<PickedFile | 'cancelled'>) {
    let picked: PickedFile | 'cancelled';
    try {
      picked = await file;
    } catch {
      picked = 'cancelled';
    }
    // Cancelling keeps whatever was there, a list of found recipes too
    if (picked === 'cancelled') return;
    setStage({ name: 'choose', reading: true, unreadable: false });
    // Lets the button show that it's working before a large file holds up the page
    await new Promise((resolve) => setTimeout(resolve, 0));
    const found = readRecipeFile(picked.bytes);
    if (found.length === 0) {
      haptics.warning();
      setStage({ name: 'choose', reading: false, unreadable: true });
      return;
    }
    const recipes = await repository.list();
    setExisting(recipes.length);
    const here = alreadyHere(found, recipes);
    setShowAll(found.length <= firstRows);
    setStage({ name: 'pick', found, here, chosen: new Set(found.map((_, index) => index).filter((index) => !here.has(index))) });
  }

  async function store(found: FileRecipe[], chosen: Set<number>) {
    const list = found.filter((_, index) => chosen.has(index));
    let failed = 0;
    setStage({ name: 'importing', done: 0, total: list.length });
    for (const [index, recipe] of list.entries()) {
      if (left.current) return;
      try {
        await storeFileRecipe(repository, recipe, t('recipeFiles.nutrition'), newRecipeCollection?.id ?? null);
      } catch {
        failed += 1;
      }
      setStage({ name: 'importing', done: index + 1, total: list.length });
    }
    haptics.success();
    setStage({ name: 'done', imported: list.length - failed, failed });
  }

  if (stage.name === 'done') {
    return (
      <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('recipeFiles.title')} />}>
        <Appear>
          <EmptyState
            drawing={CardsDoneDrawing}
            title={stage.imported === 1 ? t('recipeFiles.doneOne') : t('recipeFiles.doneMany', { count: stage.imported })}
            text={[t('recipeFiles.doneHint'), stage.failed ? t('recipeFiles.doneFailed', { count: stage.failed }) : null].filter(Boolean).join(' ')}
            action={{ label: t('recipeFiles.showRecipes'), onPress: () => router.dismissTo('/') }}
          />
        </Appear>
      </Screen>
    );
  }

  if (stage.name === 'importing') {
    return (
      <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('recipeFiles.title')} />}>
        <View style={styles.progress}>
          <Text variant="bodyStrong" accessibilityLiveRegion="polite">
            {t('recipeFiles.importing', { done: Math.min(stage.done + 1, stage.total), total: stage.total })}
          </Text>
          <ProgressBar value={stage.total ? stage.done / stage.total : 1} label={t('recipeFiles.importingLabel')} />
          <Text variant="hint">{t('recipeFiles.keepOpen')}</Text>
        </View>
      </Screen>
    );
  }

  if (stage.name === 'pick') {
    const { found, here, chosen } = stage;
    const photos = found.filter((recipe) => recipe.photo || recipe.draft?.imageUrl).length;
    const shown = showAll ? found : found.slice(0, firstRows);
    const allChosen = chosen.size === found.length;
    const choose = (next: Set<number>) => setStage({ ...stage, chosen: next });
    const overLimit = account.status === 'signedIn' && existing + chosen.size > accountRecipeLimit;
    const meta = [photos ? t('recipeFiles.withPhotos', { count: photos }) : null, here.size ? t('recipeFiles.alreadyHere', { count: here.size }) : null]
      .filter(Boolean)
      .join(' · ');

    return (
      <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('recipeFiles.title')} />}>
        <View style={styles.blocks}>
          <View style={styles.summary}>
            <View style={styles.summaryText}>
              <Text variant="heading">{found.length === 1 ? t('recipeFiles.foundOne') : t('recipeFiles.foundMany', { count: found.length })}</Text>
              {meta ? <Text variant="hint">{meta}</Text> : null}
            </View>
            <TextLink
              label={allChosen ? t('recipeFiles.selectNone') : t('recipeFiles.selectAll')}
              onPress={() => choose(allChosen ? new Set() : new Set(found.keys()))}
            />
          </View>
          <View>
            {shown.map((recipe, index) => (
              <CheckRow
                key={index}
                label={titleOf(recipe) || '…'}
                done={false}
                hint={here.has(index) ? t('recipeFiles.alreadyHereRow') : null}
                checked={chosen.has(index)}
                onChange={(checked) => {
                  const next = new Set(chosen);
                  if (checked) next.add(index);
                  else next.delete(index);
                  choose(next);
                }}
              />
            ))}
            {showAll ? null : (
              <View style={styles.more}>
                <TextLink label={t('recipeFiles.showAll', { count: found.length })} onPress={() => setShowAll(true)} />
              </View>
            )}
          </View>
          <View style={styles.action}>
            <Button
              label={
                chosen.size === 0
                  ? t('recipeFiles.importNone')
                  : chosen.size === 1
                    ? t('recipeFiles.importOne')
                    : t('recipeFiles.importMany', { count: chosen.size })
              }
              disabled={chosen.size === 0}
              onPress={() => store(found, chosen)}
              fit={!compact}
            />
            {overLimit ? <Text variant="hint">{t('recipeFiles.overLimit', { max: accountRecipeLimit })}</Text> : null}
            <View>
              <TextLink label={t('recipeFiles.chooseOther')} onPress={() => read(pickRecipeFile())} />
            </View>
          </View>
        </View>
      </Screen>
    );
  }

  return (
    <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('recipeFiles.title')} />}>
      <View style={styles.blocks}>
        <Text>{t('recipeFiles.intro')}</Text>
        <Field label={t('recipeFiles.file')} error={stage.unreadable ? t('recipeFiles.noRecipes') : null}>
          <FileDrop
            dropTitle={t('recipeFiles.dropTitle')}
            title={t('recipeFiles.chooseTitle')}
            hint={t('recipeFiles.dropHint')}
            buttonLabel={t('recipeFiles.choose')}
            busy={stage.reading}
            error={stage.unreadable}
            onChoose={() => read(pickRecipeFile())}
            onDropFile={(file) => read(readDroppedFile(file))}
          />
          {stage.unreadable ? <Text variant="hint">{t('recipeFiles.noRecipesHint')}</Text> : null}
        </Field>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  summary: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: spacing.l },
  summaryText: { flex: 1, gap: spacing.xs },
  more: { paddingTop: spacing.m, alignItems: 'flex-start' },
  action: { gap: spacing.m, alignItems: 'stretch' },
  progress: { gap: spacing.m },
});
