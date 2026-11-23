import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ChoiceChips, Sheet, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatAmount, parseAmount } from '@/lib/format';
import { allUnits, findUnitKey, normalizeUnit } from '@/lib/units';

type Props = {
  /** The ingredient's name, as the title. */
  name: string;
  amount: number | null;
  unit: string;
  onSave: (amount: number | null, unit: string) => void;
  onClose: () => void;
};

// Not a unit, the chip that lets the user type their own
const OTHER = '__other__';

/** Fixes the amount and unit of one ingredient. A unit that is not in the list can be typed under "Other". */
export function QuantityEditor({ name, amount, unit, onSave, onClose }: Props) {
  const { t, language } = useLanguage();
  const initialUnit = normalizeUnit(unit);
  const ownUnit = Boolean(initialUnit) && !findUnitKey(initialUnit);
  const [amountText, setAmountText] = useState(formatAmount(amount, language));
  const [chosenUnit, setChosenUnit] = useState(ownUnit ? '' : initialUnit);
  const [other, setOther] = useState(ownUnit);
  const [otherText, setOtherText] = useState(ownUnit ? initialUnit : '');

  function pick(key: string) {
    setOther(key === OTHER);
    if (key !== OTHER) setChosenUnit(key);
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="cardTitle">{name}</Text>
      <TextField
        label={t('form.amount')}
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        autoFocus={!ownUnit}
        selectTextOnFocus
      />
      <View style={styles.units}>
        <Text variant="label">{t('form.unit')}</Text>
        <ChoiceChips
          options={[...allUnits(language), { key: OTHER, label: t('form.otherUnit') }]}
          noneLabel={t('form.noUnit')}
          selected={other ? OTHER : chosenUnit}
          onSelect={pick}
        />
      </View>
      {other ? (
        <TextField
          accessibilityLabel={t('form.customUnit')}
          value={otherText}
          onChangeText={setOtherText}
          placeholder={t('form.customUnitPlaceholder')}
          autoFocus
        />
      ) : null}
      <Button label={t('form.done')} onPress={() => onSave(parseAmount(amountText), other ? normalizeUnit(otherText) : chosenUnit)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  units: { gap: 6 },
});
