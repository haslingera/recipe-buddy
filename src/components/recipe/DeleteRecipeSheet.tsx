import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';

type Props = {
  title: string;
  onDelete: () => Promise<void> | void;
  onClose: () => void;
};

/**
 * Asks before a recipe is deleted. A sheet of the app rather than the browser's own dialog, which iOS Safari
 * sometimes doesn't show (it counts as blocked), leaving the person with a button that does nothing.
 */
export function DeleteRecipeSheet({ title, onDelete, onClose }: Props) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);

  async function remove() {
    if (busy) return;
    setBusy(true);
    await onDelete();
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('detail.deleteConfirmTitle')}</Text>
        <Text variant="hint">{t('detail.deleteConfirmMessage', { title })}</Text>
      </View>
      <View style={styles.actions}>
        <Button label={t('detail.deleteConfirmAction')} onPress={remove} busy={busy} />
        <Button variant="text" label={t('common.cancel')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
