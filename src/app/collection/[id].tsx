import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ListGroup, ListRow, PageHeader, Screen, Text, TextField } from '@/components/ui';
import { TrashIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import {
  type CollectionProblem,
  collectionName,
  deleteCollection,
  renameCollection,
  useCollections,
} from '@/lib/collections';
import { confirmDestructive } from '@/lib/confirm';
import { useSync } from '@/lib/sync';
import { spacing } from '@/theme';

/**
 * One collection of the account's own: its name, and deleting it (its recipes move into the default collection, which
 * itself can't be deleted). Sharing it with people comes here too (phase 7, next part).
 */
export default function CollectionScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useLanguage();
  const { syncNow } = useSync();
  const { userId, collections } = useCollections();
  const collection = collections?.find((candidate) => candidate.id === id) ?? null;
  const home = collections?.find((candidate) => candidate.isDefault) ?? null;
  const shownName = collection ? collectionName(collection, t) : '';

  // What is typed, for the name as stored then; once the stored name changes (renamed elsewhere), that shows again
  const [typed, setTyped] = useState<{ base: string; value: string } | null>(null);
  const name = typed && typed.base === shownName ? typed.value : shownName;
  const setName = (value: string) => setTyped({ base: shownName, value });
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState<'rename' | 'delete' | null>(null);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState<CollectionProblem | null>(null);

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

  const owner = collection.role === 'owner';
  const changed = name.trim() !== shownName;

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
    const homeName = home ? collectionName(home, t) : t('list.title');
    const sure = await confirmDestructive({
      title: t('collections.deleteTitle', { name: shownName }),
      message: t('collections.deleteText', { home: homeName }),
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
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }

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
        {collection.isDefault ? (
          <Text variant="hint">{t('collections.defaultNote')}</Text>
        ) : owner ? (
          <ListGroup>
            <ListRow
              icon={TrashIcon}
              title={t('collections.delete')}
              description={t('collections.deleteHint', { home: home ? collectionName(home, t) : t('list.title') })}
              destructive
              disabled={busy === 'delete'}
              onPress={remove}
            />
          </ListGroup>
        ) : null}
        {problem ? <Text variant="error">{t(`collections.${problem}`)}</Text> : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  action: { gap: spacing.m },
});
