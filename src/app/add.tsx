import { router } from 'expo-router';
import { Platform } from 'react-native';

import { ListGroup, ListRow, PageHeader, Screen } from '@/components/ui';
import { CameraIcon, type Icon, LinkIcon, PencilLineIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';

type Option = {
  key: 'link' | 'photo' | 'write';
  icon: Icon;
  onPress?: () => void;
};

const options: Option[] = [
  // The import runs on our server (src/app/import+api.ts). The web app is served from there; the iOS and Android apps
  // need its address built in (the expo-router `origin`), which takes a new app build, so they keep "Coming soon" until then
  { key: 'link', icon: LinkIcon, onPress: Platform.OS === 'web' ? () => router.replace('/recipe/import') : undefined },
  { key: 'photo', icon: CameraIcon },
  { key: 'write', icon: PencilLineIcon, onPress: () => router.replace('/recipe/new') },
];

export default function AddRecipeScreen() {
  const { t } = useLanguage();

  return (
    <Screen>
      <PageHeader title={t('add.title')} />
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
