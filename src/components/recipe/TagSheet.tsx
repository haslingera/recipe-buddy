import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { namesLine } from '@/lib/collections';
import { cleanTag, type TagCount } from '@/lib/tags';
import { labelGap, spacing } from '@/theme';

type Props = {
  /** The tag as shown. */
  tag: string;
  /** How many of the recipes have it. */
  count: number;
  /** Every tag of the recipes with its count: typing one of them merges. */
  tags: TagCount[];
  /** The people the recipes are shared with, who see the change too; empty when they are nobody else's. */
  others: string[];
  /** Renames the tag (merging when `to` is another tag). */
  onRename: (to: string) => Promise<void> | void;
  onDelete: () => Promise<void> | void;
  onClose: () => void;
  /** What the field starts with instead of the tag (the atlas shows a merge). */
  initialName?: string;
};

/**
 * One tag, for every recipe that has it: a new name renames it (or, being another tag's name, merges the two), and
 * Delete takes it off its recipes. Opened from the Tags page in Settings.
 */
export function TagSheet({ tag, count, tags, others, onRename, onDelete, onClose, initialName }: Props) {
  const { t } = useLanguage();
  const [name, setName] = useState(initialName ?? tag);
  const cleaned = cleanTag(name);
  const target = cleaned !== tag ? tags.find((other) => other.tag === cleaned) : undefined;
  const changed = cleaned !== '' && cleaned !== tag;
  // Saved on the device, which takes no noticeable time and syncs later; this only keeps a second press from doing it twice
  // while the first is written
  const pressed = useRef(false);
  const shared = others.length > 0;
  const names = namesLine(others, t);
  const hint = shared
    ? count === 1
      ? t('tags.hintSharedOne', { names })
      : t('tags.hintSharedMany', { count, names })
    : count === 1
      ? t('tags.hintOne')
      : t('tags.hintMany', { count });

  async function once(action: () => Promise<void> | void) {
    if (pressed.current) return;
    pressed.current = true;
    try {
      await action();
    } finally {
      pressed.current = false;
    }
  }

  const rename = () => {
    if (changed) once(() => onRename(cleaned));
  };

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{tag}</Text>
        <Text variant="hint">{hint}</Text>
      </View>
      <TextField
        accessibilityLabel={t('tags.name')}
        value={name}
        onChangeText={setName}
        autoFocus
        selectTextOnFocus
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={rename}
        note={
          target
            ? target.count === 1
              ? t('tags.mergeNoteOne', { tag: target.tag })
              : t('tags.mergeNoteMany', { tag: target.tag, count: target.count })
            : null
        }
      />
      <View style={styles.actions}>
        <Button label={target ? t('tags.merge') : t('tags.rename')} onPress={rename} disabled={!changed} />
        <Button variant="text" destructive wide label={t('tags.delete')} onPress={() => once(onDelete)} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
