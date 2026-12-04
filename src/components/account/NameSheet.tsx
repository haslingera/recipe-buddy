import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { setMyName, type SharingProblem } from '@/lib/sharing';
import { labelGap, spacing } from '@/theme';

type Props = { userId: string; initial: string | null; onClose: () => void };

/** The name the people the account shares with see it by (Settings › Account). */
export function NameSheet({ userId, initial, onClose }: Props) {
  const { t } = useLanguage();
  const [name, setName] = useState(initial ?? '');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<SharingProblem | null>(null);

  async function save() {
    if (busy) return;
    if (!name.trim()) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setProblem(null);
    const result = await setMyName(userId, name);
    setBusy(false);
    if (result) setProblem(result);
    else onClose();
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('sharing.nameTitle')}</Text>
        <Text variant="hint">{t('sharing.nameLead')}</Text>
      </View>
      <TextField
        accessibilityLabel={t('sharing.yourName')}
        placeholder={t('sharing.yourNamePlaceholder')}
        value={name}
        onChangeText={(text) => {
          setName(text);
          setMissing(false);
        }}
        maxLength={40}
        autoFocus
        error={missing ? t('sharing.nameMissing') : null}
        onEnter={save}
      />
      <View style={styles.action}>
        <Button label={t('sharing.saveName')} onPress={save} busy={busy} />
        {problem ? <Text variant="error">{t(`sharing.${problem === 'offline' ? 'offline' : 'failed'}`)}</Text> : null}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  action: { gap: spacing.m },
});
