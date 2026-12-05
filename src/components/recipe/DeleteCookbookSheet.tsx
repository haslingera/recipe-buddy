import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, CheckRow, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';
import type { Cookbook } from '@/types/recipe';

type Props = {
  cookbook: Cookbook;
  /** How many recipes are in it, and how many of them are in another cookbook too (those are kept either way). */
  count: number;
  elsewhere: number;
  onDelete: (withRecipes: boolean) => Promise<void> | void;
  onClose: () => void;
};

/** Deleting a cookbook, which asks whether its recipes go too (off at first). */
export function DeleteCookbookSheet({ cookbook, count, elsewhere, onDelete, onClose }: Props) {
  const { t } = useLanguage();
  const [withRecipes, setWithRecipes] = useState(false);
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy) return;
    setBusy(true);
    await onDelete(withRecipes && count > elsewhere);
    setBusy(false);
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('cookbooks.deleteTitle', { name: cookbook.name })}</Text>
        <Text variant="hint">{t('cookbooks.deleteText')}</Text>
      </View>
      {count > elsewhere ? (
        <CheckRow
          label={count === 1 ? t('cookbooks.deleteRecipesOne') : t('cookbooks.deleteRecipesMany', { count })}
          hint={
            elsewhere === 0
              ? null
              : elsewhere === 1
                ? t('cookbooks.deleteKeptOne')
                : t('cookbooks.deleteKeptMany', { count: elsewhere })
          }
          checked={withRecipes}
          done={false}
          onChange={setWithRecipes}
        />
      ) : null}
      <View style={styles.actions}>
        <Button label={t('cookbooks.deleteAction')} onPress={remove} busy={busy} />
        <Button variant="text" label={t('common.cancel')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
