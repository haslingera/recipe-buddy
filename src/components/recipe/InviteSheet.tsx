import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ListGroup, ListRow, Sheet, Text, TextField } from '@/components/ui';
import { useHasTouch } from '@/components/ui/interaction';
import { CopyIcon, ShareIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { createInvite, type MemberRole, setMyName, type SharingProblem } from '@/lib/sharing';
import { shareText } from '@/lib/shareText';
import { labelGap, spacing } from '@/theme';

type Props = {
  userId: string;
  collectionName: string;
  collectionId: string;
  /** The account's name, or null when it has none yet: then it is asked here first, so the invite says who it's from. */
  myName: string | null;
  /** After a link was made, so the page lists it. */
  onInvited: () => void;
  onClose: () => void;
};

/**
 * Inviting someone to a collection: what they may do, then the link through the system's share sheet (Messages,
 * WhatsApp, mail). A computer copies it instead, and the button says so.
 */
export function InviteSheet({ userId, collectionName, collectionId, myName, onInvited, onClose }: Props) {
  const { t } = useLanguage();
  const hasTouch = useHasTouch();
  const [role, setRole] = useState<MemberRole>('editor');
  // Asked only while the account has no name; kept asking once typed, so the field doesn't vanish under the cursor
  const [asking] = useState(!myName);
  const [name, setName] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<SharingProblem | null>(null);

  async function invite() {
    if (busy) return;
    if (asking && !name.trim()) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setProblem(null);
    setCopied(false);
    const named = asking ? await setMyName(userId, name) : null;
    const answer = named ? { data: null, problem: named } : await createInvite(collectionId, role);
    setBusy(false);
    if (answer.problem) {
      setProblem(answer.problem);
      return;
    }
    onInvited();
    const outcome = await shareText({
      title: t('sharing.inviteTitle', { name: collectionName }),
      text: t('sharing.inviteMessage', { name: collectionName, link: answer.data }),
      sheet: hasTouch,
    });
    if (outcome === 'copied') setCopied(true);
    else if (outcome === 'shared') onClose();
  }

  const roles: MemberRole[] = ['editor', 'viewer'];

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('sharing.inviteTitle', { name: collectionName })}</Text>
        <Text variant="hint">{t('sharing.inviteLead')}</Text>
      </View>
      {asking ? (
        <TextField
          label={t('sharing.yourName')}
          hint={t('sharing.yourNameHint')}
          placeholder={t('sharing.yourNamePlaceholder')}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setMissing(false);
          }}
          maxLength={40}
          error={missing ? t('sharing.nameMissing') : null}
          onEnter={invite}
        />
      ) : null}
      <ListGroup accessibilityRole="radiogroup">
        {roles.map((option) => (
          <ListRow
            key={option}
            title={t(`sharing.${option}`)}
            description={t(`sharing.${option}Hint`)}
            accessory="radio"
            selected={role === option}
            onPress={() => {
              setRole(option);
              setCopied(false);
            }}
          />
        ))}
      </ListGroup>
      <View style={styles.action}>
        <Button
          label={copied ? t('sharing.linkCopied') : t('sharing.shareLink')}
          icon={hasTouch ? ShareIcon : CopyIcon}
          confirmed={copied}
          busy={busy}
          onPress={invite}
        />
        {problem ? (
          <Text variant="error">{t(`sharing.${problem === 'offline' || problem === 'limit' ? problem : 'failed'}`)}</Text>
        ) : (
          <Text variant="hint">{copied ? t('sharing.linkCopiedHint') : t('sharing.linkNote')}</Text>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  action: { gap: spacing.m },
});
