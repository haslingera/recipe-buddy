import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Appear, Text } from '@/components/ui';
import { useWindowWidth } from '@/components/ui/useCompact';
import { useLanguage } from '@/i18n';
import { steps, type Step } from '@/lib/justCook/session';
import { controlHeight, motion, pageSide, sheetTopRoom, spacing, textStyles } from '@/theme';

type Props = {
  step: Step;
  /** What the step is about, where it isn't always the same; null for nothing. */
  text?: string | null;
  /** One more quiet line under what the step is about. */
  also?: string;
  /** Back and Next, at the row's end where there is room (from 640px): the same place in every step, whatever is under it. */
  buttons?: ReactNode;
};

/** What a step asks, under its number: the same way a recipe's preparation names its steps. */
export function StepHead({ step, text, also, buttons }: Props) {
  const { t } = useLanguage();
  const width = useWindowWidth();
  return (
    // As far from the sheet's top edge as from its sides
    <View style={[styles.row, { marginTop: pageSide(width) - sheetTopRoom(width) }]}>
      {/* Only the words change with the step: the buttons stay, and with them a keyboard's focus */}
      <Appear key={step} distance={0} duration={motion.snap} style={styles.text}>
        <Text variant="groupTitle">{t('justCook.step', { number: steps.indexOf(step) + 1 })}</Text>
        <Text variant="heading" role="heading" aria-level={2}>
          {t(`justCook.${step}.title`)}
        </Text>
        {text === null ? null : <Text variant="hint">{text ?? t(`justCook.${step}.text`)}</Text>}
        {also ? <Text variant="hint">{also}</Text> : null}
      </Appear>
      {buttons ? <View style={styles.buttons}>{buttons}</View> : null}
    </View>
  );
}

const lineGap = spacing.xs / 2;
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xl },
  text: { flex: 1, minWidth: 0, gap: lineGap },
  // Their middle on the heading's
  buttons: { flexShrink: 0, marginTop: textStyles.groupTitle.lineHeight + lineGap + (textStyles.heading.lineHeight - controlHeight) / 2 },
});
