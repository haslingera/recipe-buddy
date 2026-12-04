import { ScrollView, StyleSheet, View } from 'react-native';

import { ListGroup, ListRow, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { type Collection, collectionName } from '@/lib/collections';
import { labelGap } from '@/theme';

type Props = {
  mode: 'move' | 'copy';
  recipeTitle: string;
  /** The collection the recipe is in now, named in the move's hint. */
  from: Collection | null;
  /** Where it can go: the other collections the account may add to. */
  targets: Collection[];
  onPick: (collection: Collection) => void;
  onClose: () => void;
};

/** Where a recipe moves to, or where a copy of it goes: one row per collection. */
export function CollectionPickerSheet({ mode, recipeTitle, from, targets, onPick, onClose }: Props) {
  const { t } = useLanguage();

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{mode === 'move' ? t('collections.moveTitle') : t('collections.copyTitle')}</Text>
        <Text variant="hint">
          {mode === 'move' && from
            ? t('collections.moveHint', { title: recipeTitle, name: collectionName(from, t) })
            : t('collections.copyHint', { title: recipeTitle })}
        </Text>
      </View>
      <ScrollView style={styles.scroll}>
        <ListGroup>
          {targets.map((collection) => (
            <ListRow
              key={collection.id}
              title={collectionName(collection, t)}
              accessory="chevron"
              onPress={() => {
                onClose();
                onPick(collection);
              }}
            />
          ))}
        </ListGroup>
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  scroll: { flexGrow: 0 },
});

