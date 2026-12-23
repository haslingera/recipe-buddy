import { ScrollView, StyleSheet, View } from 'react-native';

import { ListGroup, ListRow, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';

export type MissingLine = {
  /** As its row on the page shows it, amount included. */
  title: string;
  /** What it stands in for, or how the dish does without it. */
  hint?: string | null;
  /** Starts a group of the list ("For the sauce"). */
  group?: string;
};

type Props = {
  lines: MissingLine[];
  /** The one that is missing, by its place in the list. */
  onPick: (index: number) => void;
  onClose: () => void;
};

/** "What are you missing?": the recipe's ingredients as rows to press; each leads to its `IngredientSheet`. */
export function MissingSheet({ lines, onPick, onClose }: Props) {
  const { t } = useLanguage();
  const groups: { title?: string; from: number; lines: MissingLine[] }[] = [];
  lines.forEach((line, index) => {
    if (index === 0 || line.group) groups.push({ title: line.group, from: index, lines: [] });
    groups[groups.length - 1].lines.push(line);
  });
  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')} shrinks steady>
      <View>
        <Text variant="heading">{t('swap.which')}</Text>
        <Text variant="hint">{t('swap.whichHint')}</Text>
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.groups}>
        {groups.map(({ title, from, lines: rows }) => (
          <View key={from} style={styles.group}>
            {title ? <Text variant="label">{title}</Text> : null}
            <ListGroup>
              {rows.map((line, index) => (
                <ListRow key={from + index} title={line.title} description={line.hint ?? undefined} accessory="chevron" onPress={() => onPick(from + index)} />
              ))}
            </ListGroup>
          </View>
        ))}
      </ScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Runs on to the sheet's edges: a long list isn't cut off over an empty strip
  scroll: { flexGrow: 0, flexShrink: 1, marginHorizontal: -spacing.xl, marginBottom: -spacing.xl },
  groups: { gap: spacing.l, paddingHorizontal: spacing.xl, paddingBottom: spacing.xl },
  group: { gap: labelGap },
});
