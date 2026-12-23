import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { steps, type Step } from '@/lib/justCook/session';

/** What a step asks, under its number: the same way a recipe's preparation names its steps. */
export function StepHead({ step, text }: { step: Step; text?: string }) {
  const { t } = useLanguage();
  return (
    <View style={styles.head}>
      <Text variant="groupTitle">{t('justCook.step', { number: steps.indexOf(step) + 1 })}</Text>
      <Text variant="heading" role="heading" aria-level={2}>
        {t(`justCook.${step}.title`)}
      </Text>
      {text ? <Text variant="hint">{text}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  head: { gap: 2 },
});
