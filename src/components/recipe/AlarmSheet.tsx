import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';

/**
 * Asked once on Android, with the first timer: whether timers may ring on time (`useAlarmQuestion`). Allowing opens
 * Android's own page for it, so this says first what it is for.
 */
export function AlarmSheet({ onAllow, onClose }: { onAllow: () => void; onClose: () => void }) {
  const { t } = useLanguage();
  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('cook.alarmTitle')}</Text>
        <Text variant="hint">{t('cook.alarmText')}</Text>
      </View>
      <View style={styles.actions}>
        <Button label={t('cook.alarmAllow')} onPress={onAllow} />
        <Button variant="text" wide label={t('cook.alarmLater')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
