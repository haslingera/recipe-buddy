import { ScrollView, StyleSheet, View } from 'react-native';

import { ListGroup, ListRow, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { type Collection, spaceName } from '@/lib/collections';
import { labelGap } from '@/theme';

type Props = {
  /** The sets of recipes to switch between (only shown with two or more). */
  collections: Collection[];
  shownId: string;
  /** How many recipes each has on this device, by id. */
  counts: Map<string, number>;
  onChoose: (id: string) => void;
  onClose: () => void;
};

/**
 * The rare case of two sets of recipes (your own kept apart from the shared ones, or a second group): the overview's
 * title opens this to switch. Nothing is made here; a second set only comes from joining.
 */
export function CollectionSheet({ collections, shownId, counts, onChoose, onClose }: Props) {
  const { t } = useLanguage();
  const describe = (collection: Collection) => {
    const n = counts.get(collection.id) ?? 0;
    const recipes = n === 1 ? t('collections.countOne') : t('collections.countMany', { count: n });
    return collection.others.length ? `${recipes} · ${t('spaces.shared')}` : recipes;
  };

  return (
    <Sheet untitled onClose={onClose} closeLabel={t('common.close')}>
      <ScrollView style={styles.scroll}>
        <ListGroup accessibilityRole="radiogroup">
          {collections.map((collection) => (
            <ListRow
              key={collection.id}
              title={spaceName(collection, t)}
              description={describe(collection)}
              accessory="radio"
              selected={collection.id === shownId}
              onPress={() => {
                onChoose(collection.id);
                onClose();
              }}
            />
          ))}
        </ListGroup>
      </ScrollView>
      <View style={styles.hint}>
        <Text variant="hint">{t('spaces.switchHint')}</Text>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  hint: { gap: labelGap },
});
