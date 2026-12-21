import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TagSheet } from '@/components/recipe/TagSheet';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { Divider, EmptyState, MediaRow, PageHeader, Presence, Screen, SheetPresence, Text, Toast } from '@/components/ui';
import { NoteDrawing } from '@/components/ui/drawings';
import { TagIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { useTagChanges, useTagRecipes, type TagOutcome } from '@/lib/useTags';
import { colors, motion, spacing } from '@/theme';

/**
 * Every tag of the recipes shown (the set the overview shows), A to Z with how many recipes have it. A row opens the
 * tag's sheet: rename it, merge it into another by giving it that one's name, or delete it, on every recipe at once,
 * with Undo after.
 */
export default function TagsScreen() {
  const { t, language } = useLanguage();
  const trail = usePageTrail(t('tags.title'));
  const { recipes, tags, collection, editable } = useTagRecipes();
  const { change, undo } = useTagChanges(recipes, tags);
  // The atlas opens the sheet of "veggie", with another tag's name typed in, or shows the toast after a change
  const [open, setOpen] = useState<string | null>(() => (atlasScene('tagSheet') || atlasScene('tagMerge') ? 'veggie' : null));
  const [outcome, setOutcome] = useState<TagOutcome | null>(() => (atlasScene('tagUndo') ? { kind: 'merged', applied: [] } : null));
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => clearTimeout(hide.current ?? undefined), []);

  const opened = open && tags ? tags.find((entry) => entry.tag === open) : undefined;

  function show(next: TagOutcome | null) {
    setOpen(null);
    if (!next) return;
    setOutcome(next);
    clearTimeout(hide.current ?? undefined);
    hide.current = setTimeout(() => setOutcome(null), motion.toast);
  }

  return (
    <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={t('tags.title')} />}>
      <Stack.Screen options={{ title: t('tags.title') }} />
      {tags === null ? null : tags.length ? (
        <View style={styles.blocks}>
          <Text variant="hint">{editable ? t('tags.lead') : t('tags.leadViewOnly')}</Text>
          <View>
            <Presence
              items={tags.map((entry) => ({
                key: entry.tag,
                node: (
                  // A row and the line under it go as one
                  <View>
                    <View style={styles.row}>
                      <MediaRow
                        title={entry.tag}
                        description={entry.count === 1 ? t('tags.countOne') : t('tags.countMany', { count: entry.count })}
                        media={<TagIcon size={22} color={colors.muted} />}
                        onPress={editable ? () => setOpen(entry.tag) : undefined}
                      />
                    </View>
                    <Divider tight />
                  </View>
                ),
              }))}
            />
          </View>
        </View>
      ) : (
        <EmptyState drawing={NoteDrawing} title={t('tags.emptyTitle')} text={t('tags.emptyText')} />
      )}
      <SheetPresence>
        {opened && tags ? (
          <TagSheet
            tag={opened.tag}
            count={opened.count}
            tags={tags}
            others={collection?.others ?? []}
            initialName={atlasScene('tagMerge') ? (language === 'de' ? 'vegetarisch' : 'vegetarian') : undefined}
            onRename={async (to) => show(await change(opened.tag, to))}
            onDelete={async () => show(await change(opened.tag, null))}
            onClose={() => setOpen(null)}
          />
        ) : null}
      </SheetPresence>
      <Toast
        visible={outcome !== null}
        title={outcome ? t(`tags.${outcome.kind}`) : ''}
        action={{
          label: t('tags.undo'),
          onPress: () => {
            if (outcome) undo(outcome);
            clearTimeout(hide.current ?? undefined);
            setOutcome(null);
          },
        }}
        floating="bar"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.m },
  // Keeps the hover fill off the hairlines, like `RowList`
  row: { paddingVertical: spacing.xs },
});
