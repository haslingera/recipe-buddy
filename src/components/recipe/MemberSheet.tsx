import { StyleSheet, View } from 'react-native';

import { ListGroup, ListRow, Sheet, Text } from '@/components/ui';
import { TrashIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import type { MemberRole } from '@/lib/sharing';
import { labelGap, spacing } from '@/theme';

type Props = {
  name: string;
  collectionName: string;
  role: MemberRole;
  onRole: (role: MemberRole) => void;
  onRemove: () => void;
  onClose: () => void;
};

/** What the owner can change about someone in their collection: what they may do, or removing them. */
export function MemberSheet({ name, collectionName, role, onRole, onRemove, onClose }: Props) {
  const { t } = useLanguage();
  const roles: MemberRole[] = ['editor', 'viewer'];

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{t('sharing.memberTitle', { name, collection: collectionName })}</Text>
      </View>
      <View style={styles.lists}>
        <ListGroup accessibilityRole="radiogroup">
          {roles.map((option) => (
            <ListRow
              key={option}
              title={t(`sharing.${option}`)}
              description={t(`sharing.${option}Hint`)}
              accessory="radio"
              selected={role === option}
              onPress={() => onRole(option)}
            />
          ))}
        </ListGroup>
        <ListGroup>
          <ListRow icon={TrashIcon} title={t('sharing.remove')} description={t('sharing.removeHint')} destructive onPress={onRemove} />
        </ListGroup>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  heading: { gap: labelGap },
  lists: { gap: spacing.l },
});
