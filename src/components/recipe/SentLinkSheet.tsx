import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, TextLink } from '@/components/ui';
import { useHasTouch } from '@/components/ui/interaction';
import { CopyIcon, ShareIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { formatShortDate, isToday } from '@/lib/format';
import { type SendProblem, type SentLink, stopSentLink } from '@/lib/sendRecipe';
import { shareText } from '@/lib/shareText';
import { labelGap, spacing } from '@/theme';

type Props = {
  link: SentLink;
  /** After the link was stopped, so the list shows it so. */
  onStopped: () => void;
  onClose: () => void;
};

/**
 * One sent recipe: its link to share again (the same address, through the share sheet; a computer copies it) and
 * stopping it, after which it opens nothing any more. Links made before their codes were kept can only be stopped.
 */
export function SentLinkSheet({ link, onStopped, onClose }: Props) {
  const { t, language } = useLanguage();
  const hasTouch = useHasTouch();
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<SendProblem | null>(null);

  async function share() {
    if (!link.link) return;
    setProblem(null);
    const outcome = await shareText({
      title: link.title,
      text: t('send.message', { title: link.title, link: link.link }),
      sheet: hasTouch,
    });
    if (outcome === 'copied') setCopied(true);
    else if (outcome === 'shared') onClose();
  }

  async function stop() {
    if (busy) return;
    const sure = await confirmDestructive({
      title: t('sentList.stopTitle', { title: link.title }),
      message: t('sentList.stopText'),
      actionLabel: t('sentList.stopAction'),
      cancelLabel: t('collections.cancel'),
    });
    if (!sure) return;
    setBusy(true);
    setProblem(null);
    const result = await stopSentLink(link.id);
    setBusy(false);
    if (result) {
      setProblem(result);
      return;
    }
    onStopped();
    onClose();
  }

  const when = isToday(link.sentAt) ? t('sentList.sentToday') : t('sentList.sentOn', { date: formatShortDate(link.sentAt, language) });

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('sentList.sheetTitle', { title: link.title })}</Text>
        <Text variant="hint">{`${when}. ${t('send.lead')}`}</Text>
      </View>
      <View style={styles.action}>
        {link.link ? (
          <Button
            label={copied ? t('sharing.linkCopied') : hasTouch ? t('sentList.shareAgain') : t('sentList.copyAgain')}
            icon={hasTouch ? ShareIcon : CopyIcon}
            confirmed={copied}
            onPress={share}
          />
        ) : null}
        {problem ? (
          <Text variant="error">{t(`send.${problem === 'nameMissing' ? 'failed' : problem}`)}</Text>
        ) : (
          <Text variant="hint">
            {link.link ? t('sentList.sameLink') : t('sentList.noCode')} <TextLink label={t('sentList.stopAction')} onPress={stop} />
          </Text>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  action: { gap: spacing.m },
});
