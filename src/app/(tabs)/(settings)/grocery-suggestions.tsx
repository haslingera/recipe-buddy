import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { Button, Divider, EmptyState, IconButton, MediaRow, PageHeader, Presence, Screen, Text } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { ClockIcon, XIcon } from '@/components/ui/icons';
import { NoteDrawing } from '@/components/ui/drawings';
import { useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { groceryQuantity } from '@/lib/ingredient';
import { shownIngredientName } from '@/lib/ingredientName';
import { forget, forgetAll, useBoughtBefore } from '@/lib/useGroceries';
import { colors, spacing } from '@/theme';

/**
 * What was put on the grocery list before on this device, which the list suggests while typing: each with the amount
 * from last time and a cross that forgets it, and "Forget all" at the end.
 */
export default function GrocerySuggestionsScreen() {
  const { t, language } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('grocerySuggestions.title'));
  const history = useBoughtBefore();

  async function clearAll() {
    const sure = await confirmDestructive({
      title: t('grocerySuggestions.forgetAllTitle'),
      message: t('grocerySuggestions.forgetAllText'),
      actionLabel: t('grocerySuggestions.forgetAll'),
      cancelLabel: t('common.cancel'),
    });
    if (sure) forgetAll();
  }

  return (
    <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={t('grocerySuggestions.title')} />}>
      <Stack.Screen options={{ title: t('grocerySuggestions.title') }} />
      {history.length ? (
        <View style={styles.blocks}>
          <Text variant="hint">{t('grocerySuggestions.lead')}</Text>
          <View>
            <Presence
              items={history.map((entry) => ({
                key: entry.name.toLowerCase(),
                node: (
                  // A row and the line under it go as one
                  <View>
                    <View style={styles.row}>
                      <MediaRow
                        title={shownIngredientName(entry.name, false)}
                        description={groceryQuantity({ amount: entry.amount ?? null, unit: entry.unit }, language) || undefined}
                        media={<ClockIcon size={22} color={colors.muted} />}
                        trailing={
                          <IconButton
                            size="small"
                            tone="muted"
                            icon={XIcon}
                            label={t('grocerySuggestions.forget', { name: entry.name })}
                            onPress={() => forget(entry.name)}
                          />
                        }
                      />
                    </View>
                    <Divider tight />
                  </View>
                ),
              }))}
            />
          </View>
          <Button variant="secondary" size="small" fit label={t('grocerySuggestions.forgetAll')} onPress={clearAll} />
        </View>
      ) : (
        <EmptyState drawing={NoteDrawing} title={t('grocerySuggestions.emptyTitle')} text={t('grocerySuggestions.emptyText')} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.m },
  // Keeps the hover fill off the hairlines, like `RowList`
  row: { paddingVertical: spacing.xs },
});
