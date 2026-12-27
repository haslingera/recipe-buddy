import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { SignInSteps } from '@/components/account/SignInSteps';
import { LinkImportField } from '@/components/recipe/LinkImportField';
import { shownNutrition } from '@/lib/nutrition/nutrition';
import { RecipeView } from '@/components/recipe/RecipeView';
import { Button, EmptyState, FeatureBand, haptics, Notice, PageHeader, Screen, Sheet, Text, TextLink, SheetPresence } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { ChefHatIcon, DownloadSimpleIcon, LinkIcon, ShareIcon, UsersGroupIcon } from '@/components/ui/icons';
import { EmptyEnvelopeDrawing, SpillDrawing } from '@/components/ui/drawings';
import { useRecipeRepository } from '@/db';
import { openInTabs } from '@/components/navigation/openInTabs';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { atlasSentRecipe } from '@/lib/atlas/fixtures';
import { showDevTools } from '@/lib/devTools';
import { spaceName, useCollections } from '@/lib/collections';
import { readSentRecipe, saveSentRecipe, type SentAnswer, type SentRecipe } from '@/lib/sendRecipe';
import { spacing } from '@/theme';

/**
 * A recipe someone sent as a link, on the web or in the app: the recipe as it was when sent, read and cooked like any
 * other, with a note on top saying who it is from and a button to save a copy of one's own (in the recipes shown,
 * signed in; on this device, signed out). A link that opens no recipe says so. Someone new to the app (no recipes on
 * this device) is invited to try it: hints on the servings and cooking mode, and a band saying what the app does. On
 * the web, saving signed out first offers to sign in (or to keep it in this browser only); afterwards a newcomer is led
 * to their next recipe.
 */
export default function SentRecipeScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { t, language } = useLanguage();
  const repository = useRecipeRepository();
  const { newRecipeCollection } = useCollections();
  const [sent, setSent] = useState<SentRecipe | null | undefined>(undefined);
  // The way back, on the line at the page's top (a sent recipe is opened from a link: to the recipes)
  const trail = usePageTrail(sent?.recipe.title ?? t('send.pageTitle'));
  const [problem, setProblem] = useState<'offline' | 'failed' | null>(null);
  // Set once the sender has stopped the link
  const [stoppedBy, setStoppedBy] = useState<string | null>(null);
  // Counts up with each "Try again", which reads the link again
  const [attempt, setAttempt] = useState(0);
  // While Try again loads: the card stays and its button is busy
  const [retrying, setRetrying] = useState(false);
  const [busy, setBusy] = useState(false);
  // The copy once saved, to open it
  const [savedId, setSavedId] = useState<string | null>(null);
  const account = useAccount();
  // Someone without recipes here is new to the app: it shows them what it does
  const [hasNoRecipes, setNewcomer] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const saveAfterSignIn = useRef(false);
  // What the page is switched to from the dev panel or the screen atlas (src/lib/knobs.ts): who visits, saving it,
  // and what is wrong with the link (for any link, the made-up ones included)
  const knobs = useKnobs('sent');
  const newcomer = knobs.visitor === 'newcomer' ? true : knobs.visitor === 'regular' ? false : hasNoRecipes;
  useOnKnob(knobs.save, (value) => {
    setBusy(value === 'saving');
    setSavedId(value === 'saved' ? 'atlas-saved' : null);
    setSigningIn(value === 'signIn');
  });

  useEffect(() => {
    repository.list().then((recipes) => setNewcomer(recipes.length === 0));
  }, [repository]);

  const linkKnob = knobs.link;
  useEffect(() => {
    if (!token) return;
    // The screen atlas's made-up links (developer tools only), and the problems a link can have
    const made = showDevTools ? /^atlas-sample(?:-(bare|long|anonymous))?$/.exec(token) : null;
    const read: Promise<SentAnswer> =
      linkKnob === 'offline' || linkKnob === 'failed'
        ? Promise.resolve({ sent: null, stoppedBy: null, problem: linkKnob })
        : linkKnob === 'stopped'
          ? Promise.resolve({ sent: null, stoppedBy: 'Andreas', problem: null })
          : made
            ? atlasSentRecipe(language, made[1] ?? 'full').then((sent) => ({ sent, stoppedBy: null, problem: null }))
            : readSentRecipe(token);
    // An answer that comes after a newer load (Try again, another language) is dropped
    let current = true;
    read.then((answer) => {
      if (!current) return;
      setRetrying(false);
      setSent(answer.sent);
      setProblem(answer.problem);
      setStoppedBy(answer.stoppedBy);
    });
    return () => {
      current = false;
    };
  }, [token, language, attempt, linkKnob]);

  const retry = () => {
    setRetrying(true);
    setAttempt((n) => n + 1);
  };

  const save = useCallback(async () => {
    if (!sent || busy || savedId) return;
    setBusy(true);
    const id = await saveSentRecipe(
      repository,
      sent,
      newRecipeCollection?.id ?? null,
      sent.senderName ? t('send.fromSource', { name: sent.senderName }) : null,
    );
    setBusy(false);
    haptics.success();
    setSigningIn(false);
    setSavedId(id);
  }, [sent, busy, savedId, repository, newRecipeCollection, t]);

  // On the web, signed out, saving asks to sign in first, so the recipe isn't kept in one browser only by accident
  const askFirst = Platform.OS === 'web' && account.status === 'signedOut';
  const startSave = () => {
    if (askFirst) setSigningIn(true);
    else save();
  };

  useEffect(() => {
    if (account.status !== 'signedIn' || !saveAfterSignIn.current) return;
    saveAfterSignIn.current = false;
    save();
  }, [account.status, save]);

  if (problem || sent === null || stoppedBy) {
    return (
      <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('send.pageTitle')} />}>
        <Stack.Screen options={{ title: t('send.pageTitle') }} />
        {problem ? (
          <EmptyState
            drawing={SpillDrawing}
            title={problem === 'offline' ? t('common.offlineTitle') : t('send.loadFailedTitle')}
            text={problem === 'offline' ? t('send.loadOffline') : t('common.loadFailedText')}
            action={{ label: t('common.tryAgain'), onPress: retry, busy: retrying }}
          />
        ) : (
          <>
            {stoppedBy ? (
              <EmptyState drawing={EmptyEnvelopeDrawing} title={t('send.stoppedTitle')} text={t('send.stoppedText', { name: stoppedBy })} />
            ) : (
              <EmptyState drawing={EmptyEnvelopeDrawing} title={t('send.goneTitle')} text={t('send.goneText')} />
            )}
          </>
        )}
      </Screen>
    );
  }
  if (!sent) return null;

  const title = sent.recipe.title;
  // Right after saving, a newcomer is led on to their next recipe
  if (savedId && newcomer) {
    return (
      <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('tryIt.savedTitle', { title })} />}>
        <Stack.Screen options={{ title: t('tryIt.savedTitle', { title }) }} />
        <View style={styles.blocks}>
          <View style={styles.heading}>
            <Button variant="secondary" label={t('tryIt.openSaved')} onPress={() => openInTabs(`/recipe/${savedId}`)} />
          </View>
          <View style={styles.heading}>
            <Text variant="heading">{t('tryIt.nextTitle')}</Text>
            <LinkImportField />
            <TextLink label={t('tryIt.orPhoto')} onPress={() => router.replace('/add')} />
          </View>
        </View>
      </Screen>
    );
  }

  const where = newRecipeCollection ? spaceName(newRecipeCollection, t) : null;
  const note = (
    <Notice
      {...(sent.senderName ? { avatar: sent.senderName } : { icon: LinkIcon })}
      title={sent.senderName ? t('send.from', { name: sent.senderName }) : t('send.fromNoName')}
      text={
        savedId
          ? where
            ? t('send.savedIn', { collection: where })
            : t('send.saved')
          : t('send.saveHint')
      }
      action={
        savedId ? (
          <Button size="small" variant="secondary" label={t('send.open')} onPress={() => openInTabs(`/recipe/${savedId}`)} />
        ) : (
          <Button size="small" icon={DownloadSimpleIcon} label={t('send.save')} busy={busy} onPress={startSave} />
        )
      }
    />
  );

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <RecipeView
        header={{ steps: trail }}
        recipe={sent.recipe}
        photo={sent.photo}
        nutrition={{ shown: shownNutrition(sent.recipe), working: false }}
        top={note}
        tryIt={newcomer && !savedId}
        bottom={
          newcomer && !savedId ? (
            <FeatureBand
              title={sent.senderName ? t('tryIt.bandTitle', { name: sent.senderName }) : t('tryIt.bandTitleNoName')}
              features={[
                { icon: LinkIcon, title: t('tryIt.saveTitle'), text: t('tryIt.saveText') },
                { icon: ChefHatIcon, title: t('tryIt.cookTitle'), text: t('tryIt.cookText') },
                { icon: UsersGroupIcon, title: t('tryIt.shareTitle'), text: t('tryIt.shareText') },
                { icon: ShareIcon, title: t('tryIt.listTitle'), text: t('tryIt.listText') },
              ]}
              action={{ label: t('tryIt.bandAction'), onPress: startSave }}
              note={t('tryIt.bandNote')}
            />
          ) : undefined
        }
      />
      <SheetPresence>
        {signingIn && account.status !== 'signedIn' ? (
          <Sheet onClose={() => setSigningIn(false)} closeLabel={t('common.close')}>
            <View style={styles.heading}>
              <Text variant="heading">{t('tryIt.signInTitle', { title })}</Text>
              <Text variant="hint">{t('tryIt.signInText')}</Text>
            </View>
            <SignInSteps
              validate={() => {
                saveAfterSignIn.current = true;
                return true;
              }}
              footer={<TextLink label={t('tryIt.browserOnly')} onPress={save} />}
            />
          </Sheet>
        ) : null}
      </SheetPresence>
    </>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xxl },
  heading: { gap: spacing.m, alignItems: 'stretch' },
});
