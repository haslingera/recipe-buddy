import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, TextField, TextLink } from '@/components/ui';
import { useHasTouch } from '@/components/ui/interaction';
import { CopyIcon, ShareIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { cancelInvite, createInvite, type Invite, setMyName, type SharingProblem } from '@/lib/sharing';
import { shareText } from '@/lib/shareText';
import { labelGap, spacing } from '@/theme';

type Props = {
  /** The open link, if there is one: inviting shares it again. */
  openLink: Invite | null;
  userId: string;
  collectionId: string;
  /** The account's name, or null when it has none yet: then it is asked here first, so the invite says who it's from. */
  myName: string | null;
  /** After a link was made or cancelled, so the page lists it. */
  onInvited: () => void;
  onClose: () => void;
};

/**
 * Inviting someone to share your recipes: the link through the system's share sheet (Messages, WhatsApp, mail). A
 * computer copies it instead, and the button says so. There is one link, which anyone who has it can join with:
 * sharing again shares the same one, until it is cancelled here.
 */
export function InviteSheet({ openLink, userId, collectionId, myName, onInvited, onClose }: Props) {
  const { t } = useLanguage();
  const hasTouch = useHasTouch();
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
    const answer = named ? { data: null, problem: named } : await createInvite(collectionId);
    setBusy(false);
    if (answer.problem) {
      setProblem(answer.problem);
      return;
    }
    onInvited();
    const outcome = await shareText({
      title: t('spaces.inviteTitle'),
      text: t('spaces.inviteMessage', { link: answer.data }),
      sheet: hasTouch,
    });
    if (outcome === 'copied') setCopied(true);
    else if (outcome === 'shared') onClose();
  }

  const open = openLink;

  async function cancel() {
    if (!open) return;
    const sure = await confirmDestructive({
      title: t('sharing.cancelInviteTitle'),
      message: t('sharing.cancelInviteText'),
      actionLabel: t('sharing.cancelInviteAction'),
      cancelLabel: t('collections.cancel'),
    });
    if (!sure) return;
    setCopied(false);
    const result = await cancelInvite(open.id);
    if (result) setProblem(result);
    onInvited();
  }


  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('spaces.inviteTitle')}</Text>
        <Text variant="hint">{t('spaces.inviteLead')}</Text>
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
      <View style={styles.action}>
        <Button
          label={copied ? t('sharing.linkCopied') : hasTouch ? t('sharing.shareLink') : t('sharing.copyLink')}
          icon={hasTouch ? ShareIcon : CopyIcon}
          confirmed={copied}
          busy={busy}
          onPress={invite}
        />
        {problem ? (
          <Text variant="error">{t(`sharing.${problem === 'offline' || problem === 'limit' ? problem : 'failed'}`)}</Text>
        ) : copied ? (
          <Text variant="hint">{t('sharing.linkCopiedHint')}</Text>
        ) : open ? (
          // The same link as before, until it is cancelled
          <Text variant="hint">
            {t('sharing.linkOpen')}{' '}
            <TextLink label={t('sharing.cancelInviteAction')} onPress={cancel} />
          </Text>
        ) : (
          <Text variant="hint">{t('sharing.linkNote')}</Text>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  action: { gap: spacing.m },
});
