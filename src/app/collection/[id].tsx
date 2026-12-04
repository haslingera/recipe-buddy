import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InviteSheet } from '@/components/recipe/InviteSheet';
import { MemberSheet } from '@/components/recipe/MemberSheet';
import { Button, ListGroup, ListRow, PageHeader, Screen, Text, TextField } from '@/components/ui';
import { LinkIcon, LogoutIcon, TrashIcon, UserPlusIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import {
  type CollectionProblem,
  collectionName,
  deleteCollection,
  homeCollection,
  namesLine,
  renameCollection,
  showCollection,
  useCollections,
} from '@/lib/collections';
import { confirmDestructive } from '@/lib/confirm';
import {
  cancelInvite,
  collectionPeople,
  type Invite,
  type Person,
  openInvites,
  removeMember,
  setMemberRole,
  type SharingProblem,
  useMyName,
} from '@/lib/sharing';
import { useSync } from '@/lib/sync';
import { spacing } from '@/theme';

const dayMs = 24 * 60 * 60 * 1000;

/**
 * One collection: everyone in it with what they may do, and its open invite links. Its owner renames it, invites
 * people, changes their roles, removes them and deletes it (its recipes move into the default collection, and everyone
 * else keeps a copy); anyone else sees who is in it and can leave.
 */
export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { syncNow } = useSync();
  const { userId, collections, choice } = useCollections();
  const myName = useMyName();
  const collection = collections?.find((candidate) => candidate.id === id) ?? null;
  const home = homeCollection(collections);
  const shownName = collection ? collectionName(collection, t) : '';

  // What is typed, for the name as stored then; once the stored name changes (renamed elsewhere), that shows again
  const [typed, setTyped] = useState<{ base: string; value: string } | null>(null);
  const name = typed && typed.base === shownName ? typed.value : shownName;
  const setName = (value: string) => setTyped({ base: shownName, value });
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<'rename' | 'delete' | 'leave' | null>(null);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState<CollectionProblem | SharingProblem | null>(null);

  // Who is in it and the open invites, asked from the server each time the page shows
  const [people, setPeople] = useState<Person[] | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  // When the invites were loaded, for how long each has left
  const [loadedAt, setLoadedAt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [inviting, setInviting] = useState(false);
  const [managing, setManaging] = useState<Person | null>(null);
  const owner = collection?.role === 'owner';

  const load = useCallback(() => {
    if (!id) return;
    collectionPeople(id).then((answer) => {
      setLoadFailed(!!answer.problem);
      if (answer.data) setPeople(answer.data);
    });
    if (owner) {
      openInvites(id).then((answer) => {
        if (!answer.data) return;
        setInvites(answer.data);
        setLoadedAt(Date.now());
      });
    }
  }, [id, owner]);
  useFocusEffect(load);

  useEffect(() => {
    if (!saved) return;
    const timer = setTimeout(() => setSaved(false), 2000);
    return () => clearTimeout(timer);
  }, [saved]);

  if (!userId || !collection) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('collections.sheetTitle') }} />
        <Text variant="hint">{t('collections.gone')}</Text>
      </Screen>
    );
  }

  const changed = name.trim() !== shownName;
  const others = collection.others;
  const homeName = home ? collectionName(home, t) : t('list.title');

  function leavePage() {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

  async function rename() {
    if (!userId || !collection || busy || !changed) return;
    if (!name.trim()) {
      setMissing(true);
      return;
    }
    setBusy('rename');
    setProblem(null);
    const result = await renameCollection(userId, collection.id, name);
    setBusy(null);
    if (result) setProblem(result);
    else setSaved(true);
  }

  async function remove() {
    if (!userId || !collection || busy) return;
    const names = namesLine(others, t);
    const sure = await confirmDestructive({
      title: t('collections.deleteTitle', { name: shownName }),
      message: others.length
        ? t(others.length === 1 ? 'sharing.deleteSharedTextOne' : 'sharing.deleteSharedText', { home: homeName, names })
        : t('collections.deleteText', { home: homeName }),
      actionLabel: t('collections.deleteAction'),
      cancelLabel: t('collections.cancel'),
    });
    if (!sure) return;
    setBusy('delete');
    setProblem(null);
    const result = await deleteCollection(userId, collection.id);
    setBusy(null);
    if (result) {
      setProblem(result);
      return;
    }
    // Its recipes moved on the account; the next sync brings the move to this device
    syncNow();
    leavePage();
  }

  async function leave() {
    if (!userId || !collection || busy) return;
    const sure = await confirmDestructive({
      title: t('sharing.leaveTitle', { name: shownName }),
      message: t('sharing.leaveText'),
      actionLabel: t('sharing.leaveAction'),
      cancelLabel: t('collections.cancel'),
    });
    if (!sure) return;
    setBusy('leave');
    setProblem(null);
    const result = await removeMember(userId, collection.id, userId);
    setBusy(null);
    if (result) {
      setProblem(result);
      return;
    }
    // The overview no longer shows it, and the next sync takes its recipes off this device
    if (choice?.kind === 'collection' && choice.collection.id === collection.id) showCollection(userId, null);
    syncNow();
    leavePage();
  }

  async function changeRole(person: Person, role: 'editor' | 'viewer') {
    if (!userId || !collection) return;
    setManaging(null);
    setProblem(null);
    const result = await setMemberRole(userId, collection.id, person.userId, role);
    if (result) setProblem(result);
    load();
  }

  async function removePerson(person: Person) {
    if (!userId || !collection) return;
    setManaging(null);
    const personName = person.name ?? t('sharing.noName');
    const sure = await confirmDestructive({
      title: t('sharing.removeTitle', { name: personName }),
      message: t('sharing.removeText', { collection: shownName }),
      actionLabel: t('sharing.removeAction'),
      cancelLabel: t('collections.cancel'),
    });
    if (!sure) return;
    setProblem(null);
    const result = await removeMember(userId, collection.id, person.userId);
    if (result) setProblem(result);
    load();
  }

  async function withdraw(invite: Invite) {
    const sure = await confirmDestructive({
      title: t('sharing.cancelInviteTitle'),
      message: t('sharing.cancelInviteText'),
      actionLabel: t('sharing.cancelInviteAction'),
      cancelLabel: t('collections.cancel'),
    });
    if (!sure) return;
    setProblem(null);
    const result = await cancelInvite(invite.id);
    if (result) setProblem(result);
    load();
  }

  const personTitle = (person: Person) =>
    person.isMe
      ? person.name
        ? t('sharing.you', { name: person.name })
        : t('sharing.youNoName')
      : (person.name ?? t('sharing.noName'));

  const daysLeft = (invite: Invite) => {
    const left = new Date(invite.expiresAt).getTime() - loadedAt;
    return left < dayMs ? t('sharing.inviteLinkDay') : t('sharing.inviteLinkDays', { days: Math.ceil(left / dayMs) });
  };

  return (
    <Screen>
      <Stack.Screen options={{ title: shownName }} />
      <PageHeader title={shownName} />
      <View style={styles.blocks}>
        {owner ? (
          <View style={styles.action}>
            <TextField
              label={t('collections.name')}
              value={name}
              onChangeText={(text) => {
                setName(text);
                setMissing(false);
                setSaved(false);
              }}
              maxLength={60}
              error={missing ? t('collections.nameMissing') : null}
              onEnter={rename}
            />
            <Button
              variant="secondary"
              label={saved ? t('collections.nameSaved') : t('collections.saveName')}
              onPress={rename}
              busy={busy === 'rename'}
              disabled={!changed}
            />
          </View>
        ) : null}

        <View style={styles.section}>
          <Text variant="heading">{t('sharing.peopleTitle')}</Text>
          {people ? (
            <ListGroup>
              {people.map((person) => (
                <ListRow
                  key={person.userId}
                  avatar={person.name ?? ''}
                  title={personTitle(person)}
                  badge={t(`sharing.${person.role}`)}
                  accessory={owner && !person.isMe ? 'chevron' : 'none'}
                  onPress={owner && !person.isMe ? () => setManaging(person) : undefined}
                />
              ))}
              {invites.map((invite) => (
                <ListRow
                  key={invite.id}
                  icon={LinkIcon}
                  title={t('sharing.inviteLinkTitle', { role: t(`sharing.${invite.role}`) })}
                  description={daysLeft(invite)}
                  badge={t('sharing.cancelInviteAction')}
                  onPress={() => withdraw(invite)}
                />
              ))}
            </ListGroup>
          ) : loadFailed ? (
            <Text variant="error">{t('sharing.loadFailed')}</Text>
          ) : null}
          {owner ? (
            <Button variant="secondary" icon={UserPlusIcon} label={t('sharing.invite')} onPress={() => setInviting(true)} />
          ) : collection.role === 'viewer' ? (
            <Text variant="hint">{t('sharing.viewOnly')}</Text>
          ) : null}
        </View>

        {owner && collection.isDefault ? (
          <Text variant="hint">{t('collections.defaultNote')}</Text>
        ) : owner ? (
          <ListGroup>
            <ListRow
              icon={TrashIcon}
              title={t('collections.delete')}
              description={
                others.length
                  ? t(others.length === 1 ? 'sharing.deleteSharedOne' : 'sharing.deleteShared', { names: namesLine(others, t) })
                  : t('collections.deleteHint', { home: homeName })
              }
              destructive
              disabled={busy === 'delete'}
              onPress={remove}
            />
          </ListGroup>
        ) : (
          <ListGroup>
            <ListRow
              icon={LogoutIcon}
              title={t('sharing.leave')}
              description={t('sharing.leaveHint')}
              destructive
              disabled={busy === 'leave'}
              onPress={leave}
            />
          </ListGroup>
        )}
        {problem ? (
          <Text variant="error">
            {t(`sharing.${problem === 'offline' || problem === 'limit' ? problem : 'failed'}`)}
          </Text>
        ) : null}
      </View>
      {inviting ? (
        <InviteSheet
          userId={userId}
          collectionId={collection.id}
          collectionName={shownName}
          myName={myName ?? null}
          onInvited={load}
          onClose={() => setInviting(false)}
        />
      ) : null}
      {managing && managing.role !== 'owner' ? (
        <MemberSheet
          name={managing.name ?? t('sharing.noName')}
          collectionName={shownName}
          role={managing.role}
          onRole={(role) => changeRole(managing, role)}
          onRemove={() => removePerson(managing)}
          onClose={() => setManaging(null)}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  action: { gap: spacing.m },
  section: { gap: spacing.m },
});
