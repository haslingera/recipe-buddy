import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, CheckRow, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';

type Props = {
  title: string;
  text: string;
  /** A box to tick, ticked at first (removing someone: also cancel the invite link). */
  option?: string;
  actionLabel: string;
  onConfirm: (option: boolean) => Promise<void> | void;
  onClose: () => void;
};

/** Leaving, or removing someone: says up front that whoever goes keeps a copy of everything. */
export function StopSharingSheet({ title, text, option, actionLabel, onConfirm, onClose }: Props) {
  const { t } = useLanguage();
  const [ticked, setTicked] = useState(true);
  const [busy, setBusy] = useState(false);

  async function confirm() {
    if (busy) return;
    setBusy(true);
    await onConfirm(!!option && ticked);
    setBusy(false);
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{title}</Text>
        <Text variant="hint">{text}</Text>
      </View>
      {option ? <CheckRow label={option} checked={ticked} done={false} onChange={setTicked} /> : null}
      <View style={styles.actions}>
        <Button label={actionLabel} onPress={confirm} busy={busy} destructive />
        <Button variant="secondary" wide label={t('common.cancel')} onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  actions: { gap: spacing.s },
});
