import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';

type Props = {
  /** A recipe not stored yet (new, or an imported draft), rather than changes to one that is. */
  isNew: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onClose: () => void;
};

/**
 * Asks before the recipe form is left with changes that aren't saved: save them, throw them away, or keep editing, as
 * three full-width choices stacked from the strongest to the quietest, as sheets of other apps ask it. A
 * sheet of the app rather than the browser's own dialog, which iOS Safari can suppress. Closing the tab or reloading is
 * asked by the browser itself.
 */
export function UnsavedChangesSheet({ isNew, onSave, onDiscard, onClose }: Props) {
  const { t } = useLanguage();
  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{isNew ? t('form.unsavedNewTitle') : t('form.unsavedTitle')}</Text>
        <Text variant="hint">{isNew ? t('form.unsavedNewText') : t('form.unsavedText')}</Text>
      </View>
      <View style={styles.actions}>
        <Button label={isNew ? t('form.save') : t('form.saveChanges')} onPress={onSave} />
        <Button variant="secondary" wide label={isNew ? t('form.discardRecipe') : t('form.discard')} onPress={onDiscard} />
        <Button variant="text" wide label={t('form.keepEditing')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
