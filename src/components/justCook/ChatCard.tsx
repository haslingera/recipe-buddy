import { View } from 'react-native';

import { ListGroup, ListRow, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import type { Card } from '@/lib/justCook/chat';
import { spacing } from '@/theme';

/** How the dish stands: its parts and what each is for, or the groups of spices to choose from. It shows, and is never pressed. */
export function ChatCard({ card }: { card: Card }) {
  const { t } = useLanguage();
  return (
    <View style={{ gap: spacing.s }}>
      <Text variant="groupTitle" accessibilityRole="header" aria-level={2}>
        {t(`justCook.chat.${card.kind}`)}
      </Text>
      <ListGroup>
        {card.kind === 'taste'
          ? card.groups.map(({ name, spices }) => <ListRow key={name} readOnly title={name} description={spices} />)
          : card.rows.map(({ part, name }) => (
              <ListRow
                key={part}
                readOnly
                title={t('justCook.chat.part', { part: t(`justCook.chat.parts.${part}`) })}
                value={name ? { text: name } : { text: t('justCook.chat.missing'), missing: true }}
                description={t(`justCook.chat.why.${part}`)}
              />
            ))}
      </ListGroup>
    </View>
  );
}
