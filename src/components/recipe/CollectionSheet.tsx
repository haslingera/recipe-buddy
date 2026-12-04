import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, ListGroup, ListRow, Sheet, Text, TextField } from '@/components/ui';
import { PlusIcon, UsersGroupIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { type Collection, type CollectionChoice, type CollectionProblem, collectionName, createCollection, sharedLine } from '@/lib/collections';
import { labelGap, spacing } from '@/theme';

type Props = {
  userId: string;
  collections: Collection[];
  choice: CollectionChoice;
  /** How many recipes each collection has on this device, by id. */
  counts: Map<string, number>;
  onChoose: (id: string | 'all') => void;
  onClose: () => void;
};

/**
 * The overview's collections, opened from its title: "All recipes", then each collection to switch to; below them the
 * way to manage the one shown and to start a new one (whose name is asked in the same sheet).
 */
export function CollectionSheet({ userId, collections, choice, counts, onChoose, onClose }: Props) {
  const { t } = useLanguage();
  const [step, setStep] = useState<'choose' | 'new'>('choose');
  const count = (n: number) => (n === 1 ? t('collections.countOne') : t('collections.countMany', { count: n }));
  const shown = choice.kind === 'collection' ? choice.collection : null;
  // Who a collection is shared with only says something once one of them is shared ("Only you" beside "With Lena")
  const anyShared = collections.some((collection) => collection.others.length > 0);
  const describe = (collection: Collection) => {
    const recipes = count(counts.get(collection.id) ?? 0);
    return anyShared ? `${sharedLine(collection, t)} · ${recipes}` : recipes;
  };

  if (step === 'new') return <NewCollection userId={userId} onClose={onClose} />;

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('collections.sheetTitle')}</Text>
        <Text variant="hint">{t('collections.sheetHint')}</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.lists}>
        <ListGroup accessibilityRole="radiogroup">
          {collections.length > 1 ? (
            <ListRow
              title={t('collections.all')}
              description={t('collections.allHint')}
              accessory="radio"
              selected={choice.kind === 'all'}
              onPress={() => {
                onChoose('all');
                onClose();
              }}
            />
          ) : null}
          {collections.map((collection) => (
            <ListRow
              key={collection.id}
              title={collectionName(collection, t)}
              description={describe(collection)}
              accessory="radio"
              selected={shown?.id === collection.id}
              onPress={() => {
                onChoose(collection.id);
                onClose();
              }}
            />
          ))}
        </ListGroup>
        <ListGroup>
          {shown ? (
            <ListRow
              icon={UsersGroupIcon}
              title={t(shown.role === 'owner' ? 'collections.share' : 'collections.people', { name: collectionName(shown, t) })}
              description={t(shown.role === 'owner' ? 'collections.shareHint' : 'collections.peopleHint')}
              accessory="chevron"
              onPress={() => {
                onClose();
                router.push(`/collection/${shown.id}`);
              }}
            />
          ) : null}
          <ListRow icon={PlusIcon} iconColor="green" title={t('collections.new')} description={t('collections.newHint')} onPress={() => setStep('new')} />
        </ListGroup>
      </ScrollView>
    </Sheet>
  );
}

/** The name of a new collection; creating it switches the overview to it. */
function NewCollection({ userId, onClose }: { userId: string; onClose: () => void }) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<CollectionProblem | null>(null);

  async function create() {
    if (busy) return;
    if (!name.trim()) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setProblem(null);
    const result = await createCollection(userId, name);
    setBusy(false);
    if (result) setProblem(result);
    else onClose();
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('collections.newTitle')}</Text>
        <Text variant="hint">{t('collections.newLead')}</Text>
      </View>
      <TextField
          label={t('collections.name')}
          placeholder={t('collections.namePlaceholder')}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setMissing(false);
          }}
          maxLength={60}
          autoFocus
          error={missing ? t('collections.nameMissing') : null}
          onEnter={create}
        />
      <View style={styles.action}>
        <Button label={t('collections.create')} onPress={create} busy={busy} />
        {problem ? <Text variant="error">{t(`collections.${problem}`)}</Text> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  scroll: { flexGrow: 0 },
  lists: { gap: spacing.l },
  action: { gap: spacing.m },
});
