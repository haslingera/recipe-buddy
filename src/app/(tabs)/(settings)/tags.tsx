import { router, Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useTagSheet } from '@/components/recipe/useTagSheet';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { Button, Divider, EmptyState, MediaRow, PageHeader, Presence, Screen, Text, Toast } from '@/components/ui';
import { NoteDrawing } from '@/components/ui/drawings';
import { TagIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { useKnobs } from '@/lib/knobs';
import { minRecipes } from '@/lib/tagTidy';
import { colors, spacing } from '@/theme';

/**
 * Every tag of the recipes shown (the set the overview shows), A to Z with how many recipes have it. A row opens the
 * tag's sheet: rename it, merge it into another by giving it that one's name, or delete it, on every recipe at once,
 * with Undo after. "Tidy up" goes through them one question at a time (/tidy-tags).
 */
export default function TagsScreen() {
  const { t } = useLanguage();
  const trail = usePageTrail(t('tags.title'));
  // Switched from the dev panel or the screen atlas (src/lib/knobs.ts): the sheet of "veggie", also with another
  // tag's name typed in, or the toast after a change
  const { tags, recipeCount, editable, jump, open, sheet, toast } = useTagSheet({ knobs: useKnobs('tags') });

  return (
    <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={t('tags.title')} />}>
      <Stack.Screen options={{ title: t('tags.title') }} />
      {tags === null ? null : (
        // The last tag's room closes as the empty state's opens
        <Presence
          items={[
            tags.length
              ? {
                  key: 'list',
                  node: (
                    <View style={styles.blocks}>
                      <Text variant="hint">{editable ? t('tags.lead') : t('tags.leadViewOnly')}</Text>
                      {editable && recipeCount !== null && recipeCount >= minRecipes ? (
                        <Button variant="secondary" size="small" icon={TagIcon} label={t('tagTidy.start')} onPress={() => router.push('/tidy-tags')} />
                      ) : null}
                      <View>
                        <Presence
                          swap={jump !== null}
                          items={tags.map((entry) => ({
                            key: entry.tag,
                            still: entry.tag === jump,
                            node: (
                              // A row and the line under it go as one
                              <View>
                                <View style={styles.row}>
                                  <MediaRow
                                    title={entry.tag}
                                    description={entry.count === 1 ? t('tags.countOne') : t('tags.countMany', { count: entry.count })}
                                    media={<TagIcon size={22} color={colors.muted} />}
                                    onPress={editable ? () => open(entry.tag) : undefined}
                                  />
                                </View>
                                <Divider tight />
                              </View>
                            ),
                          }))}
                        />
                      </View>
                    </View>
                  ),
                }
              : { key: 'empty', node: <EmptyState drawing={NoteDrawing} title={t('tags.emptyTitle')} text={t('tags.emptyText')} /> },
          ]}
        />
      )}
      {sheet}
      <Toast {...toast} floating="bar" />
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.m },
  // Keeps the hover fill off the hairlines, like `RowList`
  row: { paddingVertical: spacing.xs },
});
