import { Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { TagSheet } from '@/components/recipe/TagSheet';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { Divider, EmptyState, MediaRow, PageHeader, Presence, roomTime, Screen, SheetPresence, Text, Toast } from '@/components/ui';
import { NoteDrawing } from '@/components/ui/drawings';
import { TagIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { type TagCount } from '@/lib/tags';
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
  const { recipes, tags: current, collection, editable, reload } = useTagRecipes();
  const { change, undo } = useTagChanges(recipes, current);
  // While a change is written recipe by recipe, the list stays as it was, then takes the result in one step
  const [held, setHeld] = useState<TagCount[] | null>(null);
  const tags = held ?? current;
  // A renamed tag takes its new place in A to Z at once, under the closing sheet: no room closes where it was and
  // none opens where it goes (`Presence swap`, the new row `still`)
  const [jump, setJump] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<TagOutcome | null>(null);
  // Switched from the dev panel or the screen atlas (src/lib/knobs.ts): the sheet of "veggie", also with another
  // tag's name typed in, or the toast after a change
  const knobs = useKnobs('tags');
  useOnKnob(knobs.sheet, (value) => setOpen(value ? 'veggie' : null));
  useOnKnob(knobs.changed, (value) => setOutcome(value === 'merged' ? { kind: 'merged', from: 'veggie', to: 'vegetarian', applied: [] } : null));
  const hide = useRef<ReturnType<typeof setTimeout> | null>(null);
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      clearTimeout(hide.current ?? undefined);
      clearTimeout(settle.current ?? undefined);
    },
    [],
  );

  const opened = open && tags ? tags.find((entry) => entry.tag === open) : undefined;

  /** Writes a change (or an undo) with the list held, then lets the list take it in one step. */
  async function run<T>(work: () => Promise<T>, arriving: (result: T) => string | null): Promise<T> {
    setHeld(tags);
    try {
      const result = await work();
      await reload();
      setJump(arriving(result));
      clearTimeout(settle.current ?? undefined);
      settle.current = setTimeout(() => setJump(null), roomTime);
      return result;
    } finally {
      setHeld(null);
    }
  }

  async function apply(from: string, to: string | null) {
    const next = await run(
      () => change(from, to),
      (result) => (result?.kind === 'renamed' ? result.to : null),
    );
    setOpen(null);
    // Nothing written (each recipe changed meanwhile, by a sync): the list shows how things are, and no toast says otherwise
    if (!next?.applied.length) return;
    setOutcome(next);
    clearTimeout(hide.current ?? undefined);
    hide.current = setTimeout(() => setOutcome(null), motion.toast);
  }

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
                  ),
                }
              : { key: 'empty', node: <EmptyState drawing={NoteDrawing} title={t('tags.emptyTitle')} text={t('tags.emptyText')} /> },
          ]}
        />
      )}
      <SheetPresence>
        {opened && tags ? (
          <TagSheet
            key={knobs.sheet ?? 'real'}
            tag={opened.tag}
            count={opened.count}
            tags={tags}
            others={collection?.others ?? []}
            initialName={knobs.sheet === 'merge' ? (language === 'de' ? 'vegetarisch' : 'vegetarian') : undefined}
            onRename={(to) => apply(opened.tag, to)}
            onDelete={() => apply(opened.tag, null)}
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
            const done = outcome;
            clearTimeout(hide.current ?? undefined);
            setOutcome(null);
            // Undoing a rename brings the old name back in its place the same way
            if (done) run(() => undo(done), () => (done.kind === 'renamed' ? done.from : null));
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
