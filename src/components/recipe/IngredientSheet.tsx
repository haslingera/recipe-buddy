import { Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ChoiceChips, Sheet, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatAmount, parseAmount } from '@/lib/format';
import { allUnits, findUnitKey, normalizeUnit } from '@/lib/units';
import type { Ingredient } from '@/types/recipe';

type Props = {
  ingredient: Ingredient;
  onSave: (changes: Pick<Ingredient, 'name' | 'amount' | 'unit'>) => void;
  /** Takes the ingredient out of the recipe. */
  onRemove: () => void;
  onClose: () => void;
};

// Not a unit, the chip that lets the user type their own
const OTHER = '__other__';

/** Edits one ingredient: name, amount and unit. A unit that is not in the list can be typed under "Other". */
export function IngredientSheet({ ingredient, onSave, onRemove, onClose }: Props) {
  const { t, language } = useLanguage();
  const initialUnit = normalizeUnit(ingredient.unit);
  const ownUnit = Boolean(initialUnit) && !findUnitKey(initialUnit);
  const [name, setName] = useState(ingredient.name);
  const [amountText, setAmountText] = useState(formatAmount(ingredient.amount, language));
  const [chosenUnit, setChosenUnit] = useState(ownUnit ? '' : initialUnit);
  const [other, setOther] = useState(ownUnit);
  const [otherText, setOtherText] = useState(ownUnit ? initialUnit : '');

  function pick(key: string) {
    setOther(key === OTHER);
    if (key !== OTHER) setChosenUnit(key);
  }

  function save() {
    onSave({
      // A name can't be emptied; the ingredient is removed with its own button
      name: name.trim() || ingredient.name,
      amount: parseAmount(amountText),
      unit: other ? normalizeUnit(otherText) : chosenUnit,
    });
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="cardTitle">{t('form.editIngredientTitle')}</Text>
      <TextField label={t('form.ingredient')} value={name} onChangeText={setName} onEnter={save} autoFocus />
      <TextField
        label={t('form.amount')}
        value={amountText}
        onChangeText={setAmountText}
        keyboardType="decimal-pad"
        onEnter={save}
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
          onEnter={save}
          autoFocus
        />
      ) : null}
      <Button label={t('form.done')} onPress={save} />
      <View style={styles.remove}>
        <Button variant="text" icon={Trash2} label={t('form.removeIngredientAction')} onPress={onRemove} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  units: { gap: 6 },
  remove: { alignItems: 'center' },
});
