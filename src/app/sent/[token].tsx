import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';

import { RecipeView } from '@/components/recipe/RecipeView';
import { Button, Card, EmptyState, haptics, Notice, PageHeader, Screen, Text } from '@/components/ui';
import { DownloadSimpleIcon, LinkIcon } from '@/components/ui/icons';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { collectionName, useCollections } from '@/lib/collections';
import { readSentRecipe, saveSentRecipe, type SentRecipe } from '@/lib/sendRecipe';

/**
 * A recipe someone sent as a link, on the web or in the app: the recipe as it was when sent, read and cooked like any
 * other, with a note on top saying who it is from and a button to save a copy of one's own (in the collection shown,
 * signed in; on this device, signed out). A link that opens no recipe says so.
 */
export default function SentRecipeScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const { t } = useLanguage();
  const repository = useRecipeRepository();
  const { newRecipeCollection } = useCollections();
  const [sent, setSent] = useState<SentRecipe | null | undefined>(undefined);
  const [problem, setProblem] = useState<'offline' | 'failed' | null>(null);
  // Set once the sender has stopped the link
  const [stoppedBy, setStoppedBy] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // The copy once saved, to open it
  const [savedId, setSavedId] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    readSentRecipe(token).then((answer) => {
      setSent(answer.sent);
      setProblem(answer.problem);
      setStoppedBy(answer.stoppedBy);
    });
  }, [token]);

  async function save() {
    if (!sent || busy) return;
    setBusy(true);
    const id = await saveSentRecipe(
      repository,
      sent,
      newRecipeCollection?.id ?? null,
      t('send.fromSource', { name: sent.senderName }),
    );
    setBusy(false);
    haptics.success();
    setSavedId(id);
  }

  if (problem || sent === null || stoppedBy) {
    return (
      <Screen>
        <Stack.Screen options={{ title: t('send.pageTitle') }} />
        <PageHeader title={t('send.pageTitle')} />
        {problem ? (
          <Text variant="error">{t(`send.${problem === 'offline' ? 'loadOffline' : 'loadFailed'}`)}</Text>
        ) : (
          <Card>
            {stoppedBy ? (
              <EmptyState icon={LinkIcon} title={t('send.stoppedTitle')} text={t('send.stoppedText', { name: stoppedBy })} />
            ) : (
              <EmptyState icon={LinkIcon} title={t('send.goneTitle')} text={t('send.goneText')} />
            )}
          </Card>
        )}
      </Screen>
    );
  }
  if (!sent) return null;

  const where = newRecipeCollection ? collectionName(newRecipeCollection, t) : null;
  const note = (
    <Notice
      avatar={sent.senderName}
      title={t('send.from', { name: sent.senderName })}
      text={
        savedId
          ? where
            ? t('send.savedIn', { collection: where })
            : t('send.saved')
          : t('send.saveHint')
      }
      action={
        savedId ? (
          <Button size="small" variant="secondary" label={t('send.open')} onPress={() => router.replace(`/recipe/${savedId}`)} />
        ) : (
          <Button size="small" icon={DownloadSimpleIcon} label={t('send.save')} busy={busy} onPress={save} />
        )
      }
    />
  );

  return (
    <>
      <Stack.Screen options={{ title: '' }} />
      <RecipeView recipe={sent.recipe} photo={sent.photo} top={note} />
    </>
  );
}
