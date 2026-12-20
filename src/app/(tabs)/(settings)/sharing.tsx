import { router, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InviteSheet } from '@/components/recipe/InviteSheet';
import { StopSharingSheet } from '@/components/recipe/StopSharingSheet';
import { Button, ListGroup, ListRow, PageHeader, Screen, Text, SheetPresence } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { useHasTouch } from '@/components/ui/interaction';
import { CopyIcon, LinkIcon, LogoutIcon, ShareIcon, UserPlusIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { homeCollection, namesLine, sharedCollection, showCollection, useCollections } from '@/lib/collections';
import {
  cancelInvite,
  collectionPeople,
  createInvite,
  type Invite,
  openInvites,
  type Person,
  removeMember,
  type SharingProblem,
  useMyName,
} from '@/lib/sharing';
import { shareText } from '@/lib/shareText';
import { useSync } from '@/lib/sync';
import { spacing } from '@/theme';

/**
 * Sharing your recipes with the people you cook with: everything (recipes, cookbooks, notes and ratings), everyone can
 * change it, and whoever leaves keeps a copy. Before anyone joined, it explains that and shares the invite link; then it
 * lists the people. Whoever invited removes people and cancels the link; anyone else can stop sharing.
 */
export default function SharingScreen() {
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('spaces.shareTitle'));
  const hasTouch = useHasTouch();
  const repository = useRecipeRepository();
  const { syncNow } = useSync();
  const { userId, collections } = useCollections();
  const myName = useMyName();
  const home = homeCollection(collections);
  const collection = sharedCollection(collections) ?? home;
  const owner = collection?.role === 'owner';

  const [people, setPeople] = useState<Person[] | null>(null);
  const [invite, setInvite] = useState<Invite | null>(null);
  const [inviting, setInviting] = useState(false);
  const [stopping, setStopping] = useState<Person | 'me' | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<SharingProblem | null>(null);
  const [counts, setCounts] = useState({ recipes: 0, cookbooks: 0 });

  const id = collection?.id ?? null;
  const load = useCallback(() => {
    if (!id) return;
    collectionPeople(id).then((answer) => answer.data && setPeople(answer.data));
    if (owner) openInvites(id).then((answer) => answer.data && setInvite(answer.data[0] ?? null));
  }, [id, owner]);
  useFocusEffect(load);

  useEffect(() => {
    if (!id) return;
    const place = (collectionId: string | null) => collectionId ?? home?.id ?? null;
    const count = async () => {
      const [recipes, cookbooks] = await Promise.all([repository.list(), repository.listCookbooks()]);
      setCounts({
        recipes: recipes.filter((recipe) => place(recipe.collectionId) === id).length,
        cookbooks: cookbooks.filter((cookbook) => place(cookbook.collectionId) === id).length,
      });
    };
    count();
    return repository.subscribe(count, 'recipes');
  }, [repository, id, home?.id]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timer);
  }, [copied]);

  if (!userId || !collection) {
    return (
      <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={t('spaces.shareTitle')} />}>
        <Stack.Screen options={{ title: t('spaces.shareTitle') }} />
        <Text>{t('spaces.shareLead')}</Text>
        <Button label={t('account.syncTitle')} onPress={() => router.push('/sign-in')} />
      </Screen>
    );
  }

  const others = collection.others;
  const shared = others.length > 0;
  const title = shared ? t('spaces.sharedWith', { names: namesLine(others, t) }) : t('spaces.shareTitle');

  // The link straight to the share sheet; the sheet only when the account has no name yet (the invite says who it's from)
  async function share() {
    if (!collection || busy) return;
    if (!myName) {
      setInviting(true);
      return;
    }
    setBusy(true);
    setProblem(null);
    const answer = await createInvite(collection.id);
    setBusy(false);
    if (answer.problem) {
      setProblem(answer.problem);
      return;
    }
    load();
    const outcome = await shareText({ title: t('spaces.inviteTitle'), text: t('spaces.inviteMessage', { link: answer.data }), sheet: hasTouch });
    if (outcome === 'copied') setCopied(true);
  }

  async function leave() {
    if (!userId || !collection) return;
    const result = await removeMember(userId, collection.id, userId);
    if (result) {
      setProblem(result);
      setStopping(null);
      return;
    }
    // Their copies come down, the shared recipes leave this device, with the next sync
    showCollection(userId, null);
    syncNow();
    setStopping(null);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function remove(person: Person, cancelLink: boolean) {
    if (!userId || !collection) return;
    const result = await removeMember(userId, collection.id, person.userId);
    if (!result && cancelLink && invite) await cancelInvite(invite.id);
    setStopping(null);
    if (result) setProblem(result);
    load();
  }

  const personTitle = (person: Person) => (person.isMe ? t('spaces.you') : (person.name ?? t('sharing.noName')));
  const personHint = (person: Person) => {
    if (person.role !== 'owner') return undefined;
    if (person.isMe) return others.length ? t('spaces.invited', { names: namesLine(others, t) }) : undefined;
    return t('spaces.invitedYou');
  };
  const recipeCount = counts.recipes === 1 ? t('spaces.recipesOne') : t('spaces.recipesMany', { count: counts.recipes });
  const cookbookCount = counts.cookbooks === 1 ? t('spaces.cookbooksOne') : t('spaces.cookbooksMany', { count: counts.cookbooks });
  const errorText = problem ? t(`sharing.${problem === 'offline' || problem === 'limit' ? problem : 'failed'}`) : null;
  const shareButton = (
    <Button
      label={copied ? t('sharing.linkCopied') : hasTouch ? t('sharing.shareLink') : t('sharing.copyLink')}
      icon={hasTouch ? ShareIcon : CopyIcon}
      confirmed={copied}
      busy={busy}
      onPress={share}
    />
  );

  return (
    <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={title} />}>
      <Stack.Screen options={{ title }} />
      {!shared ? (
        <View style={styles.blocks}>
          <View style={styles.text}>
            <Text>{t('spaces.shareLead')}</Text>
            <Text variant="hint">{t('spaces.shareNote')}</Text>
          </View>
          <View style={styles.action}>
            {shareButton}
            {errorText ? <Text variant="error">{errorText}</Text> : copied ? <Text variant="hint">{t('sharing.linkCopiedHint')}</Text> : null}
          </View>
          {invite ? (
            <ListGroup>
              <ListRow icon={LinkIcon} title={t('spaces.link')} description={t('sharing.inviteLinkHint')} accessory="chevron" onPress={() => setInviting(true)} />
            </ListGroup>
          ) : null}
          <Text variant="hint">{t('spaces.sendInstead')}</Text>
        </View>
      ) : (
        <View style={styles.blocks}>
          <Text variant="hint">{`${recipeCount}, ${cookbookCount}`}</Text>
          {people ? (
            <ListGroup>
              {people.map((person) => (
                <ListRow
                  key={person.userId}
                  avatar={person.name ?? ''}
                  title={personTitle(person)}
                  description={personHint(person)}
                  accessory={owner && !person.isMe ? 'chevron' : 'none'}
                  onPress={owner && !person.isMe ? () => setStopping(person) : undefined}
                />
              ))}
              {owner && invite ? (
                <ListRow icon={LinkIcon} title={t('spaces.link')} description={t('sharing.inviteLinkHint')} accessory="chevron" onPress={() => setInviting(true)} />
              ) : null}
            </ListGroup>
          ) : null}
          {owner ? (
            <View style={styles.action}>
              <Button variant="secondary" icon={UserPlusIcon} label={t('spaces.inviteMore')} onPress={() => setInviting(true)} />
              {errorText ? <Text variant="error">{errorText}</Text> : null}
            </View>
          ) : (
            <View style={styles.action}>
              <ListGroup>
                <ListRow icon={LogoutIcon} title={t('spaces.stop')} description={t('spaces.stopHint')} destructive onPress={() => setStopping('me')} />
              </ListGroup>
              {errorText ? <Text variant="error">{errorText}</Text> : null}
            </View>
          )}
        </View>
      )}
      <SheetPresence>
        {inviting ? (
          <InviteSheet
            openLink={invite}
            userId={userId}
            collectionId={collection.id}
            myName={myName ?? null}
            onInvited={load}
            onClose={() => setInviting(false)}
          />
        ) : null}
      </SheetPresence>
      <SheetPresence>
        {stopping === 'me' ? (
          <StopSharingSheet
            title={t('spaces.stopTitle', { names: namesLine(others, t) })}
            text={t('spaces.stopText', { recipes: recipeCount, cookbooks: cookbookCount })}
            actionLabel={t('spaces.stop')}
            onConfirm={leave}
            onClose={() => setStopping(null)}
          />
        ) : stopping ? (
          <StopSharingSheet
            title={t('spaces.removeTitle', { name: stopping.name ?? t('sharing.noName') })}
            text={t('spaces.removeText', { name: stopping.name ?? t('sharing.noName') })}
            option={invite ? t('spaces.removeCancelLink') : undefined}
            actionLabel={t('spaces.removeAction', { name: stopping.name ?? t('sharing.noName') })}
            onConfirm={(cancelLink) => remove(stopping, cancelLink)}
            onClose={() => setStopping(null)}
          />
        ) : null}
      </SheetPresence>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  text: { gap: spacing.m },
  action: { gap: spacing.m },
});
