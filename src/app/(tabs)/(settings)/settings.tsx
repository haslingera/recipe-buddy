import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { NameSheet } from '@/components/account/NameSheet';
import { haptics, ListGroup, ListRow, Screen, Text, SheetPresence } from '@/components/ui';
import { CheckCircleIcon, ClockIcon, CloudUploadIcon, DangerCircleIcon, LinkIcon, UsersGroupIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { languageNames, languages, useLanguage, type LanguagePreference } from '@/i18n';
import { showDevTools } from '@/lib/devTools';
import { useAccount } from '@/lib/account';
import { setJustCookOn, useJustCookOn } from '@/lib/beta';
import { sampledPreferences } from '@/lib/atlas/foodPreferences';
import { namesLine, sharedCollection, useCollections } from '@/lib/collections';
import { useTagRecipes } from '@/lib/useTags';
import { confirmDestructive } from '@/lib/confirm';
import { preferencesLine } from '@/lib/diet/diet';
import { useFoodPreferences } from '@/lib/foodPreferences';
import { useKnobs } from '@/lib/knobs';
import { formatSyncedTime } from '@/lib/format';
import { useMyName } from '@/lib/sharing';
import { exportRecipes } from '@/lib/recipeFiles/importRecipes';
import { deleteAccount, signOut, useSync, useSyncStatus } from '@/lib/sync';
import { useBoughtBefore } from '@/lib/useGroceries';
import { useSentLinks } from '@/lib/useSentLinks';
import { samplePhoto } from '@/lib/samplePhoto';
import { sampleRecipe } from '@/lib/sampleRecipe';
import { resetTestProfile, testProfile } from '@/lib/testProfile';
import type { UnitSystem } from '@/lib/unitConversion';
import { setUnitSystem, useUnitSystem } from '@/lib/unitPreference';
import { spacing } from '@/theme';

export default function SettingsScreen() {
  const { t, language, preference, setPreference } = useLanguage();
  const { title: titleKnob, diet: dietKnob } = useKnobs('settings');
  const ownPreferences = useFoodPreferences();
  const preferences = sampledPreferences(dietKnob, language) ?? ownPreferences;
  const repository = useRecipeRepository();
  const { newRecipeCollection } = useCollections();
  const unitSystem = useUnitSystem();
  const justCook = useJustCookOn();
  // The things the grocery list suggests while typing, managed on a page of their own
  const remembered = useBoughtBefore().length;
  const unitChoices: { value: UnitSystem; label: string; hint: string }[] = [
    { value: 'written', label: t('settings.unitsWritten'), hint: t('settings.unitsWrittenHint') },
    { value: 'metric', label: t('settings.unitsMetric'), hint: t('settings.unitsMetricHint') },
    { value: 'us', label: t('settings.unitsUs'), hint: t('settings.unitsUsHint') },
  ];

  const choices: { value: LanguagePreference; label: string; hint?: string }[] = [
    { value: 'system', label: t('settings.system'), hint: t('settings.systemHint') },
    ...languages.map((language) => ({ value: language, label: languageNames[language] })),
  ];

  // Switched to its title shrunk (the page scrolled down) from the dev panel or the screen atlas (src/lib/knobs.ts),
  // which opens the page again so it starts that way
  return (
    <Screen key={titleKnob ?? 'real'} floating="bar" sideRoomAbove shrinkingTitle={{ title: t('settings.title'), startShrunk: titleKnob === 'shrunk' }}>
      <AccountSection />
      <SharingSection />

      <Text variant="groupTitle" style={styles.section}>
        {t('foodPreferences.title')}
      </Text>
      <ListGroup>
        <ListRow
          title={t('foodPreferences.row')}
          description={preferencesLine(preferences, t) ?? t('foodPreferences.none')}
          accessory="chevron"
          onPress={() => router.push('/food-preferences')}
        />
      </ListGroup>

      <Text variant="groupTitle" style={styles.section}>
        {t('settings.language')}
      </Text>
      <ListGroup accessibilityRole="radiogroup">
        {choices.map((choice) => (
          <ListRow
            key={choice.value}
            title={choice.label}
            description={choice.hint}
            accessory="radio"
            selected={preference === choice.value}
            onPress={() => setPreference(choice.value)}
          />
        ))}
      </ListGroup>

      <Text variant="groupTitle" style={styles.section}>
        {t('settings.units')}
      </Text>
      <ListGroup accessibilityRole="radiogroup">
        {unitChoices.map((choice) => (
          <ListRow
            key={choice.value}
            title={choice.label}
            description={choice.hint}
            accessory="radio"
            selected={unitSystem === choice.value}
            onPress={() => setUnitSystem(choice.value)}
          />
        ))}
      </ListGroup>
      <Text variant="hint">{t('settings.unitsNote')}</Text>

      <Text variant="groupTitle" style={styles.section}>
        {t('settings.grocerySection')}
      </Text>
      <ListGroup>
        <ListRow
          icon={ClockIcon}
          title={t('settings.grocerySuggestions')}
          description={
            remembered === 0
              ? t('settings.grocerySuggestionsNone')
              : t(remembered === 1 ? 'settings.grocerySuggestionsOne' : 'settings.grocerySuggestionsCount', { count: remembered })
          }
          accessory="chevron"
          onPress={() => router.push('/grocery-suggestions')}
        />
      </ListGroup>

      <RecipesSection />

      {showDevTools && (
        <>
          <Text variant="groupTitle" style={styles.section}>
            {t('settings.developer')}
          </Text>
          <ListGroup>
            <ListRow
              title={t('settings.catalog')}
              description={t('settings.catalogHint')}
              accessory="chevron"
              onPress={() => router.push('/dev/components')}
            />
            <ListRow
              title={t('settings.atlas')}
              description={t('settings.atlasHint')}
              accessory="chevron"
              onPress={() => router.push('/dev/screens')}
            />
            <ListRow
              title={t('settings.sample')}
              description={t('settings.sampleHint')}
              accessory="chevron"
              onPress={async () => {
                const id = await repository.create(sampleRecipe(language), newRecipeCollection?.id ?? null);
                router.push(`/recipe/${id}`);
              }}
            />
            <ListRow
              title={t('settings.photoSample')}
              description={t('settings.photoSampleHint')}
              accessory="chevron"
              onPress={async () => {
                const imagePath = await repository.savePhoto(await samplePhoto());
                const id = await repository.create({ ...sampleRecipe(language, 'curry'), imagePath }, newRecipeCollection?.id ?? null);
                router.push(`/recipe/${id}`);
              }}
            />
            {testProfile() ? (
              <ListRow
                title={t('settings.resetTestProfile', { name: testProfile() })}
                description={t('settings.resetTestProfileHint')}
                accessory="chevron"
                onPress={async () => {
                  const confirmed = await confirmDestructive({
                    title: t('settings.resetTestProfileConfirmTitle', { name: testProfile() }),
                    message: t('settings.resetTestProfileConfirmMessage'),
                    actionLabel: t('settings.resetTestProfileAction'),
                    cancelLabel: t('common.cancel'),
                  });
                  if (confirmed) resetTestProfile();
                }}
              />
            ) : null}
          </ListGroup>
        </>
      )}

      <Text variant="groupTitle" style={styles.section}>
        {t('settings.beta')}
      </Text>
      <ListGroup>
        <ListRow title={t('tabs.justCook')} description={t('settings.justCookHint')} accessory="switch" selected={justCook} onPress={() => setJustCookOn(!justCook)} />
      </ListGroup>
      <Text variant="hint">{t('settings.betaNote')}</Text>

      <Text variant="groupTitle" style={styles.section}>
        {t('settings.about')}
      </Text>
      <ListGroup>
        <ListRow title={t('credits.title')} description={t('credits.rowHint')} accessory="chevron" onPress={() => router.push('/credits')} />
      </ListGroup>
    </Screen>
  );
}

type ExportState = { name: 'idle' } | { name: 'packing'; done: number; total: number } | { name: 'done'; file: string; shared: boolean } | { name: 'empty' | 'failed' };

/** Importing a file of recipes, and exporting them all into one. The export's row says how it is doing. */
function RecipesSection() {
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const account = useAccount();
  const [exporting, setExporting] = useState<ExportState>({ name: 'idle' });
  // Once a recipe was sent as a link, the list of them is here (stopped ones don't count as links)
  const { links: sent } = useSentLinks(account.status === 'signedIn');
  const sentCount = sent?.filter((link) => !link.stoppedAt).length ?? 0;
  // The tags of the recipes shown, for the line under the Tags row
  const tagCount = useTagRecipes({ shown: false }).tags?.length ?? 0;

  async function exportAll() {
    if (exporting.name === 'packing') return;
    setExporting({ name: 'packing', done: 0, total: 0 });
    try {
      const { name, result } = await exportRecipes(repository, (done, total) => setExporting({ name: 'packing', done, total }));
      setExporting(name ? { name: 'done', file: name, shared: result === 'shared' } : { name: 'empty' });
    } catch (error) {
      console.warn(`Export failed: ${error instanceof Error ? error.message : String(error)}`);
      setExporting({ name: 'failed' });
    }
  }

  const exportLine =
    exporting.name === 'packing'
      ? t('settings.exportPacking', { done: Math.min(exporting.done + 1, Math.max(exporting.total, 1)), total: Math.max(exporting.total, 1) })
      : exporting.name === 'done'
        ? exporting.shared
          ? t('settings.exportShared', { name: exporting.file })
          : t('settings.exportSaved', { name: exporting.file })
        : exporting.name === 'empty'
          ? t('settings.exportEmpty')
          : exporting.name === 'failed'
            ? t('settings.exportFailed')
            : t('settings.exportRecipesHint');

  return (
    <>
      <Text variant="groupTitle" style={styles.section}>
        {t('settings.recipes')}
      </Text>
      <ListGroup>
        <ListRow
          title={t('settings.importRecipes')}
          description={t('settings.importRecipesHint')}
          accessory="chevron"
          onPress={() => router.push('/import-recipes')}
        />
        <ListRow
          title={t('settings.tags')}
          description={tagCount === 0 ? t('settings.tagsNone') : tagCount === 1 ? t('settings.tagsOne') : t('settings.tagsMany', { count: tagCount })}
          accessory="chevron"
          onPress={() => router.push('/tags')}
        />
        <ListRow
          title={t('settings.exportRecipes')}
          description={exportLine}
          descriptionAlert={exporting.name === 'failed'}
          onPress={exportAll}
        />
        {sent?.length ? (
          <ListRow
            icon={LinkIcon}
            title={t('settings.sentRecipes')}
            description={t(sentCount === 1 ? 'settings.sentRecipesOne' : 'settings.sentRecipesCount', { count: sentCount })}
            accessory="chevron"
            onPress={() => router.push('/sent-recipes')}
          />
        ) : null}
      </ListGroup>
      <Text variant="hint">{t('settings.recipesNote')}</Text>
    </>
  );
}

/** Signing in to sync, or the account and how its sync is doing. */
/** Sharing all your recipes with the people you cook with: set up once, so it lives here. Signed out, sign-in comes first. */
function SharingSection() {
  const { t } = useLanguage();
  const account = useAccount();
  const { collections } = useCollections();
  if (account.status === 'unknown') return null;
  const shared = sharedCollection(collections);
  return (
    <>
      <Text variant="groupTitle" style={styles.section}>
        {t('spaces.section')}
      </Text>
      <ListGroup>
        <ListRow
          icon={UsersGroupIcon}
          title={shared ? t('spaces.sharedWith', { names: namesLine(shared.others, t) }) : t('spaces.shareTitle')}
          description={shared ? t('spaces.sharedHint') : t('spaces.shareHint')}
          accessory="chevron"
          onPress={() => router.push(account.status === 'signedIn' ? '/sharing' : '/sign-in')}
        />
      </ListGroup>
    </>
  );
}

function AccountSection() {
  const { t, language } = useLanguage();
  const account = useAccount();
  const status = useSyncStatus();
  const { syncNow, forget } = useSync();
  const [deleteFailed, setDeleteFailed] = useState(false);
  const myName = useMyName();
  const [naming, setNaming] = useState(false);

  // While the stored session is read at start, the section keeps its place without guessing
  if (account.status === 'unknown') return <Text variant="groupTitle">{t('account.section')}</Text>;

  if (account.status === 'signedOut') {
    return (
      <>
        <Text variant="groupTitle">{t('account.section')}</Text>
        <ListGroup>
          <ListRow
            icon={CloudUploadIcon}
            title={t('account.syncTitle')}
            description={t('account.syncHint')}
            accessory="chevron"
            onPress={() => router.push('/sign-in')}
          />
        </ListGroup>
        <Text variant="hint">{t('account.optional')}</Text>
      </>
    );
  }

  const { userId, email } = account;
  const when = status.lastSynced ? formatSyncedTime(status.lastSynced, language, t) : null;
  const problem = status.problem && !status.syncing ? status.problem : null;
  const line = status.syncing
    ? t('account.syncing')
    : problem
      ? when
        ? t('account.notSince', { when })
        : t('account.notYet')
      : when
        ? t('account.synced', { when })
        : t('account.notYet');

  return (
    <>
      <Text variant="groupTitle">{t('account.section')}</Text>
      <ListGroup>
        <ListRow
          icon={problem ? DangerCircleIcon : CheckCircleIcon}
          iconColor={problem ? 'accent' : 'green'}
          title={email}
          description={line}
          descriptionAlert={!!problem}
        />
        {problem && problem !== 'limit' ? (
          <ListRow
            title={t('account.syncNow')}
            description={
              status.waiting === 1
                ? t('account.waitingOne')
                : status.waiting > 1
                  ? t('account.waitingMany', { count: status.waiting })
                  : undefined
            }
            onPress={syncNow}
          />
        ) : null}
        <ListRow
          avatar={myName ?? ''}
          title={myName ?? t('sharing.nameRow')}
          description={myName ? t('sharing.nameRow') : t('sharing.nameRowEmpty')}
          accessory="chevron"
          onPress={() => setNaming(true)}
        />
        <ListRow
          title={t('account.signOut')}
          description={t('account.signOutHint')}
          onPress={async () => {
            const confirmed = await confirmDestructive({
              title: t('account.signOutTitle'),
              message: t('account.signOutMessage'),
              actionLabel: t('account.signOut'),
              cancelLabel: t('common.cancel'),
            });
            if (confirmed) await signOut(forget, userId);
          }}
        />
        <ListRow
          title={t('account.deleteAccount')}
          destructive
          onPress={async () => {
            setDeleteFailed(false);
            haptics.warning();
            const confirmed = await confirmDestructive({
              title: t('account.deleteTitle'),
              message: t('account.deleteMessage'),
              actionLabel: t('account.deleteAccount'),
              cancelLabel: t('common.cancel'),
            });
            if (confirmed && !(await deleteAccount(forget, userId))) setDeleteFailed(true);
          }}
        />
      </ListGroup>
      {deleteFailed ? (
        <Text variant="error">{t('account.deleteFailed')}</Text>
      ) : problem ? (
        <Text variant="hint">{t(`account.${problem}`)}</Text>
      ) : null}
      <SheetPresence>
        {naming ? <NameSheet userId={userId} initial={myName ?? null} onClose={() => setNaming(false)} /> : null}
      </SheetPresence>
    </>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.l },
});
