import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ChoiceChips, Sheet, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatAmount, parseAmount } from '@/lib/format';
import { allUnits, normalizeUnit } from '@/lib/units';

type Props = {
  /** The ingredient's name, as the title. */
  name: string;
  amount: number | null;
  unit: string;
  onSave: (amount: number | null, unit: string) => void;
  onClose: () => void;
};

/** Fixes the amount and unit of one ingredient. */
export function QuantityEditor({ name, amount, unit, onSave, onClose }: Props) {
  const { t, language } = useLanguage();
  const [amountText, setAmountText] = useState(formatAmount(amount, language));
  const [chosenUnit, setChosenUnit] = useState(normalizeUnit(unit));

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="cardTitle">{name}</Text>
      <TextField
        label={t('form.amount')}
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        autoFocus
        selectTextOnFocus
      />
      <View style={styles.units}>
        <Text variant="label">{t('form.unit')}</Text>
        <ChoiceChips options={allUnits(language)} noneLabel={t('form.noUnit')} selected={chosenUnit} onSelect={setChosenUnit} />
      </View>
      <Button label={t('form.done')} onPress={() => onSave(parseAmount(amountText), chosenUnit)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  units: { gap: 6 },
});
