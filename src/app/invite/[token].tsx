import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SignInSteps } from '@/components/account/SignInSteps';
import { AvatarStack, Button, EmptyState, Notice, PageHeader, Screen, Text, TextField } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { CheckCircleIcon, UsersGroupIcon } from '@/components/ui/icons';
import { MugsDrawing, SpillDrawing, TornCardDrawing } from '@/components/ui/drawings';
import { useRecipeRepository } from '@/db';
import { useKnobs } from '@/lib/knobs';
import { openInTabs } from '@/components/navigation/openInTabs';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { namesLine, showCollection } from '@/lib/collections';
import { acceptInvite, inviteInfo, type InviteInfo, setMyName, type SharingProblem, useMyName } from '@/lib/sharing';
import { useSync } from '@/lib/sync';
import { labelGap, spacing } from '@/theme';

/**
 * What an invite link opens, on the web or in the app: whose collection it is and what the invited person may do in
 * it. Signed out, they sign in with their email on this page (with their name, so the others see who joined) and are
 * in; signed in, it is one button. A used, expired or cancelled link says so.
 */
export default function InviteScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('invite.title'));
  const account = useAccount();
  const myName = useMyName();
  const repository = useRecipeRepository();
  const { syncNow } = useSync();
  const [info, setInfo] = useState<InviteInfo | null>(null);
  const [loadProblem, setLoadProblem] = useState<SharingProblem | null>(null);
  const [name, setName] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<SharingProblem | null>(null);
  const [recipeCount, setRecipeCount] = useState(0);
  // Signing in on this page means joining right after
  const joinAfterSignIn = useRef(false);
  // Counts up with each "Try again", which reads the invite again
  const [attempt, setAttempt] = useState(0);
  // While Try again loads: the card stays and its button is busy
  const [retrying, setRetrying] = useState(false);

  // Switched to a problem from the dev panel or the screen atlas (src/lib/knobs.ts)
  const problemKnob = useKnobs('invite').problem;
  useEffect(() => {
    if (!token) return;
    const scene: SharingProblem | null = problemKnob === 'offline' || problemKnob === 'failed' ? problemKnob : null;
    const read = scene ? Promise.resolve({ data: null, problem: scene }) : inviteInfo(token);
    // An answer that comes after a newer load (Try again, signing in) is dropped
    let current = true;
    read.then((answer) => {
      if (!current) return;
      setRetrying(false);
      setInfo(answer.data);
      setLoadProblem(answer.problem);
    });
    return () => {
      current = false;
    };
  }, [token, account.status, attempt, problemKnob]);

  useEffect(() => {
    repository.list().then((recipes) => setRecipeCount(recipes.length));
  }, [repository]);

  const signedIn = account.status === 'signedIn';
  // Signed out the name is always asked (it is unknown until signed in); signed in only if there is none yet
  const asksName = !signedIn || myName === null;

  const join = useCallback(async () => {
    if (account.status !== 'signedIn' || !token) return;
    setBusy(true);
    setProblem(null);
    const named = name.trim() ? await setMyName(account.userId, name) : null;
    const answer = named ? { data: null, problem: named } : await acceptInvite(account.userId, token);
    setBusy(false);
    if (answer.problem) {
      setProblem(answer.problem);
      return;
    }
    // The shared recipes are shown, and sync brings them. Someone with recipes of their own is asked about them first
    showCollection(account.userId, answer.data);
    const own = (await repository.list()).filter((recipe) => recipe.collectionId !== answer.data);
    if (own.length) {
      router.replace(`/join?collection=${answer.data}`);
    } else {
      syncNow();
      openInTabs('/');
    }
  }, [account, token, name, syncNow, repository]);

  useEffect(() => {
    if (account.status !== 'signedIn' || !joinAfterSignIn.current) return;
    joinAfterSignIn.current = false;
    join();
  }, [account.status, join]);

  function nameGiven() {
    if (asksName && !name.trim()) {
      setMissing(true);
      return false;
    }
    return true;
  }

  if (!token) return null;
  const owner = info?.ownerName ?? '';

  const nameField = asksName ? (
    <TextField
      label={t('sharing.yourName')}
      hint={t('sharing.yourNameHint')}
      placeholder={t('sharing.yourNamePlaceholder')}
      value={name}
      onChangeText={(text) => {
        setName(text);
        setMissing(false);
      }}
      maxLength={40}
      error={missing ? t('sharing.nameMissing') : null}
    />
  ) : null;

  const joinProblem = problem
    ? t(`invite.${problem === 'offline' || problem === 'limit' || problem === 'used' || problem === 'expired' || problem === 'gone' ? problem : 'failed'}`)
    : null;

  let content;
  if (loadProblem) {
    content = (
      <EmptyState
        drawing={SpillDrawing}
        title={loadProblem === 'offline' ? t('common.offlineTitle') : t('invite.loadFailedTitle')}
        text={loadProblem === 'offline' ? t('invite.loadOffline') : t('common.loadFailedText')}
        action={{
          label: t('common.tryAgain'),
          onPress: () => {
            setRetrying(true);
            setAttempt((n) => n + 1);
          },
          busy: retrying,
        }}
      />
    );
  } else if (!info) {
    content = null;
  } else if (info.member && signedIn) {
    content = (
      <EmptyState
        drawing={MugsDrawing}
        title={t('spaces.memberTitle')}
        text={t('invite.memberText')}
        action={{
          label: t('invite.open'),
          onPress: () => {
            if (info.collectionId) showCollection(account.userId, info.collectionId);
            openInTabs('/');
          },
        }}
      />
    );
  } else if (info.status !== 'open') {
    content = (
      <EmptyState
        drawing={TornCardDrawing}
        title={t('invite.deadTitle')}
        text={`${t(`invite.${info.status}`)} ${owner ? t('invite.askAgain', { name: owner }) : t('invite.askAgainNoName')}`}
      />
    );
  } else {
    const recipes = info.recipeCount === 1 ? t('spaces.recipesOne') : t('spaces.recipesMany', { count: info.recipeCount });
    const lead = t('spaces.inviteLeadPage', { names: namesLine(info.people, t), recipes });
    content = (
      <View style={styles.blocks}>
        <View style={styles.intro}>
          {info.people.length ? <AvatarStack names={info.people} /> : null}
          <Text variant="heading">{owner ? t('spaces.invitesYou', { name: owner }) : t('spaces.invitesYouNoName')}</Text>
          <Text>{lead}</Text>
        </View>
        {signedIn ? (
          <>
            {nameField}
            <View style={styles.action}>
              <Button label={t('invite.joinAction')} icon={UsersGroupIcon} busy={busy} onPress={() => nameGiven() && join()} />
              {joinProblem ? <Text variant="error">{joinProblem}</Text> : null}
            </View>
          </>
        ) : (
          <>
            <SignInSteps
              validate={() => {
                if (!nameGiven()) return false;
                joinAfterSignIn.current = true;
                return true;
              }}
              footer={
                recipeCount ? <Notice icon={CheckCircleIcon} title={t('signIn.keptTitle')} text={t('spaces.keptOnJoin')} /> : null
              }
            >
              {nameField}
            </SignInSteps>
            {joinProblem ? <Text variant="error">{joinProblem}</Text> : null}
          </>
        )}
      </View>
    );
  }

  return (
    <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('invite.title')} />}>
      <Stack.Screen options={{ title: t('invite.title') }} />
      {content}
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  intro: { gap: labelGap },
  action: { gap: spacing.m },
});
