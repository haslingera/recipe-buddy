import { router } from 'expo-router';
import { Camera, Link, PenLine, type LucideIcon } from 'lucide-react-native';

import { ListGroup, ListRow, Screen, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';

type Option = {
  key: 'link' | 'photo' | 'write';
  icon: LucideIcon;
  onPress?: () => void;
};

const options: Option[] = [
  { key: 'link', icon: Link },
  { key: 'photo', icon: Camera },
  { key: 'write', icon: PenLine, onPress: () => router.replace('/recipe/new') },
];

export default function AddRecipeScreen() {
  const { t } = useLanguage();

  return (
    <Screen>
      <Text variant="hint">{t('add.intro')}</Text>
      <ListGroup>
        {options.map((option) => (
          <ListRow
            key={option.key}
            icon={option.icon}
            title={t(`add.${option.key}Title`)}
            description={t(`add.${option.key}Description`)}
            onPress={option.onPress}
            disabled={!option.onPress}
            badge={option.onPress ? undefined : t('add.soon')}
            accessory="chevron"
          />
        ))}
      </ListGroup>
    </Screen>
  );
}
