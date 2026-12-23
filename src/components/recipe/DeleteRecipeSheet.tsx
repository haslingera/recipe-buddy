import { useRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';

type Props = {
  /** The recipe's title, or of the first of several. */
  title: string;
  /** Several recipes at once (selected in a list). */
  count?: number;
  onDelete: () => Promise<void> | void;
  onClose: () => void;
};

/**
 * Asks before a recipe is deleted. A sheet of the app rather than the browser's own dialog, which iOS Safari
 * sometimes doesn't show (it counts as blocked), leaving the person with a button that does nothing.
 */
export function DeleteRecipeSheet({ title, count = 1, onDelete, onClose }: Props) {
  const several = count > 1;
  const { t } = useLanguage();
  // Saved on the device, which takes no noticeable time and syncs later, so the sheet shows no wait; this only
  // keeps a second press from doing it twice
  const pressed = useRef(false);

  async function remove() {
    if (pressed.current) return;
    pressed.current = true;
    await onDelete();
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{several ? t('select.deleteRecipesTitle', { count }) : t('detail.deleteConfirmTitle')}</Text>
        <Text variant="hint">{several ? t('select.deleteRecipesText') : t('detail.deleteConfirmMessage', { title })}</Text>
      </View>
      <View style={styles.actions}>
        <Button label={several ? t('select.deleteRecipesAction', { count }) : t('detail.deleteConfirmAction')} onPress={remove} destructive />
        <Button variant="secondary" wide label={t('common.cancel')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
