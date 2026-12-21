import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { SentLinkSheet } from '@/components/recipe/SentLinkSheet';
import { EmptyState, MediaRow, PageHeader, Photo, RowList, Screen, Text, SheetPresence } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { EnvelopeDrawing } from '@/components/ui/drawings';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { formatShortDate, isToday } from '@/lib/format';
import type { SentLink } from '@/lib/sendRecipe';
import { useSentLinks } from '@/lib/useSentLinks';
import { spacing } from '@/theme';

/**
 * Every recipe the account sent as a link, newest first, each with the photo it was sent with. A link can be shared
 * again or stopped; a stopped one stays, quieter, for a while.
 */
export default function SentRecipesScreen() {
  const { t, language } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('sentList.title'));
  const account = useAccount();
  const { links, problem, reload } = useSentLinks(account.status === 'signedIn');
  const [open, setOpen] = useState<SentLink | null>(null);

  const day = (time: string) => (isToday(time) ? null : formatShortDate(time, language));
  const noteOf = (link: SentLink) => {
    if (link.stoppedAt) return t('sentList.stoppedOn', { date: day(link.stoppedAt) ?? t('sentList.todayWord') });
    const date = day(link.sentAt);
    return date ? t('sentList.sentOn', { date }) : t('sentList.sentToday');
  };

  return (
    <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={t('sentList.title')} />}>
      <Stack.Screen options={{ title: t('sentList.title') }} />
      {links && links.length ? (
        <View style={styles.blocks}>
          <Text variant="hint">{t('sentList.lead')}</Text>
          <RowList
            items={links}
            keyOf={(link) => link.id}
            renderItem={(link) => (
              <MediaRow
                title={link.title}
                description={noteOf(link)}
                dimmed={!!link.stoppedAt}
                media={link.photo ? <Photo fill source={link.photo} label={t('detail.photoAlt', { title: link.title })} /> : undefined}
                onPress={link.stoppedAt ? undefined : () => setOpen(link)}
              />
            )}
          />
        </View>
      ) : links ? (
        <EmptyState drawing={EnvelopeDrawing} title={t('sentList.emptyTitle')} text={t('sentList.emptyText')} />
      ) : problem ? (
        <Text variant="error">{t(`send.${problem === 'nameMissing' ? 'failed' : problem}`)}</Text>
      ) : null}
      <SheetPresence>
        {open ? <SentLinkSheet link={open} onStopped={reload} onClose={() => setOpen(null)} /> : null}
      </SheetPresence>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.m },
});
