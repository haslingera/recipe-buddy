import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, CheckRow, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';
import type { Cookbook } from '@/types/recipe';

type Props = {
  /** One cookbook, or several selected in the list of cookbooks. */
  cookbooks: Cookbook[];
  /** How many recipes are in them, and how many of those are in another cookbook too (those are kept either way). */
  count: number;
  elsewhere: number;
  onDelete: (withRecipes: boolean) => Promise<void> | void;
  onClose: () => void;
};

/** Deleting a cookbook, which asks whether its recipes go too (off at first). */
export function DeleteCookbookSheet({ cookbooks, count, elsewhere, onDelete, onClose }: Props) {
  const several = cookbooks.length > 1;
  const { t } = useLanguage();
  const [withRecipes, setWithRecipes] = useState(false);
  // Saved on the device, which takes no noticeable time and syncs later, so the sheet shows no wait; this only
  // keeps a second press from doing it twice
  const pressed = useRef(false);

  async function remove() {
    if (pressed.current) return;
    pressed.current = true;
    await onDelete(withRecipes && count > elsewhere);
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">
          {several ? t('select.deleteCookbooksTitle', { count: cookbooks.length }) : t('cookbooks.deleteTitle', { name: cookbooks[0]?.name ?? '' })}
        </Text>
        <Text variant="hint">{several ? t('select.deleteCookbooksText') : t('cookbooks.deleteText')}</Text>
      </View>
      {count > elsewhere ? (
        <CheckRow
          label={
            several
              ? count === 1
                ? t('select.deleteCookbooksRecipesOne')
                : t('select.deleteCookbooksRecipesMany', { count })
              : count === 1
                ? t('cookbooks.deleteRecipesOne')
                : t('cookbooks.deleteRecipesMany', { count })
          }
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
        <Button
          label={several ? t('select.deleteCookbooksAction', { count: cookbooks.length }) : t('cookbooks.deleteAction')}
          onPress={remove}
          destructive
        />
        <Button variant="secondary" wide label={t('common.cancel')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
