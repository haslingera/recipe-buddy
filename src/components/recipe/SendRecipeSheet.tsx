import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, TextField } from '@/components/ui';
import { useHasTouch } from '@/components/ui/interaction';
import { CopyIcon, ShareIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { type SendProblem, sendRecipe } from '@/lib/sendRecipe';
import { setMyName, useMyName } from '@/lib/sharing';
import { shareText } from '@/lib/shareText';
import { labelGap, spacing } from '@/theme';
import type { Recipe } from '@/types/recipe';

type Props = {
  userId: string;
  recipe: Recipe;
  onClose: () => void;
};

/**
 * Sending one recipe as a link: anyone who has it sees the recipe as it is now and can save a copy of their own. The
 * link goes through the system's share sheet (Messages, WhatsApp, mail); a computer copies it, and the button says so.
 * The link says who sent it, so an account without a name is asked for one here first.
 */
export function SendRecipeSheet({ userId, recipe, onClose }: Props) {
  const { t } = useLanguage();
  const hasTouch = useHasTouch();
  const repository = useRecipeRepository();
  const myName = useMyName();
  // Asked while the account has no name; kept asking once typed, so the field doesn't vanish under the cursor
  const [asking, setAsking] = useState(myName === null);
  const [name, setName] = useState('');
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [problem, setProblem] = useState<SendProblem | null>(null);
  // Made once per opening: sharing again shares the same link
  const [link, setLink] = useState<string | null>(null);

  async function send() {
    if (busy) return;
    if (asking && !name.trim()) {
      setMissing(true);
      return;
    }
    setBusy(true);
    setProblem(null);
    setCopied(false);
    let shared = link;
    if (!shared) {
      const named = asking ? await setMyName(userId, name) : null;
      const answer = named
        ? { link: null, problem: named === 'offline' ? ('offline' as const) : ('failed' as const) }
        : await sendRecipe(repository, recipe);
      if (answer.problem) {
        setBusy(false);
        setProblem(answer.problem);
        if (answer.problem === 'nameMissing') {
          setAsking(true);
          setMissing(true);
        }
        return;
      }
      shared = answer.link;
      setLink(shared);
    }
    setBusy(false);
    const outcome = await shareText({
      title: recipe.title,
      text: t('send.message', { title: recipe.title, link: shared }),
      sheet: hasTouch,
    });
    if (outcome === 'copied') setCopied(true);
    else if (outcome === 'shared') onClose();
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('send.title', { title: recipe.title })}</Text>
        <Text variant="hint">{t('send.lead')}</Text>
      </View>
      {asking ? (
        <TextField
          label={t('sharing.yourName')}
          hint={t('send.yourNameHint')}
          placeholder={t('sharing.yourNamePlaceholder')}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setMissing(false);
          }}
          maxLength={40}
          error={missing ? t('sharing.nameMissing') : null}
          onEnter={send}
        />
      ) : null}
      <View style={styles.action}>
        <Button
          label={copied ? t('sharing.linkCopied') : hasTouch ? t('send.shareLink') : t('send.copyLink')}
          icon={hasTouch ? ShareIcon : CopyIcon}
          confirmed={copied}
          busy={busy}
          onPress={send}
        />
        {problem && problem !== 'nameMissing' ? (
          <Text variant="error">{t(`send.${problem}`)}</Text>
        ) : copied ? (
          <Text variant="hint">{t('send.copiedHint')}</Text>
        ) : (
          <Text variant="hint">{t('send.note')}</Text>
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  action: { gap: spacing.m },
});
