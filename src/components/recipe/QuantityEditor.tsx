import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Button, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { formatAmount, parseAmount } from '@/lib/format';
import { allUnits, normalizeUnit } from '@/lib/units';
import { colors, radius, shadow, spacing } from '@/theme';

import { UnitChips } from './UnitChips';

type Props = {
  /** The ingredient's name, as the title. */
  name: string;
  amount: number | null;
  unit: string;
  onSave: (amount: number | null, unit: string) => void;
  onClose: () => void;
};

/** Fixes the amount and unit of one ingredient. A bottom sheet on a phone, a centered card on a wide screen. */
export function QuantityEditor({ name, amount, unit, onSave, onClose }: Props) {
  const { t, language } = useLanguage();
  const { width } = useWindowDimensions();
  const [amountText, setAmountText] = useState(formatAmount(amount, language));
  const [chosenUnit, setChosenUnit] = useState(normalizeUnit(unit));
  const sheet = width < 600;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={[styles.container, sheet ? styles.bottom : styles.center]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.backdrop} />
        <View style={[styles.panel, sheet ? styles.sheet : styles.card]}>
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
            <UnitChips options={allUnits(language)} noneLabel={t('form.noUnit')} selected={chosenUnit} onSelect={setChosenUnit} />
          </View>
          <Button label={t('form.done')} onPress={() => onSave(parseAmount(amountText), chosenUnit)} />
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(42, 29, 22, 0.4)' },
  panel: { backgroundColor: colors.surface, padding: spacing.xl, gap: spacing.l, ...shadow.raised },
  sheet: { borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
  card: { width: '100%', maxWidth: 440, borderRadius: radius.large },
  units: { gap: 6 },
});
