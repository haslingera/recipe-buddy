import type { Ref } from 'react';
import { StyleSheet, View } from 'react-native';

import { Stepper, Text, type TextFieldRef } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { spacing } from '@/theme';

type Props = {
  value: number | null;
  onChange: (value: number | null) => void;
  /** Enter in the number field. */
  onEnter?: () => void;
  ref?: Ref<TextFieldRef>;
};

/** "for 2 servings" with a small stepper, for the heading of the ingredients: the amounts are for this many. */
export function ServingsControl({ value, onChange, onEnter, ref }: Props) {
  const { t } = useLanguage();

  return (
    <View style={styles.row}>
      <Text variant="hint">{t('form.servingsBefore')}</Text>
      <Stepper
        size="small"
        ref={ref}
        onEnter={onEnter}
        value={value}
        onChange={onChange}
        label={t('form.servings')}
        decreaseLabel={t('form.servingsDecrease')}
        increaseLabel={t('form.servingsIncrease')}
      />
      <Text variant="hint">{value === 1 ? t('form.servingsAfterOne') : t('form.servingsAfter')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
});
