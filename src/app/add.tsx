import { router } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { LinkImportField } from '@/components/recipe/LinkImportField';
import { Divider, ListGroup, ListRow, PageHeader, Screen } from '@/components/ui';
import { CameraIcon, LinkIcon, PencilLineIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { spacing } from '@/theme';

// The link import runs on our server (src/app/import+api.ts). The web app is served from there; the iOS and Android
// apps need its address built in (the expo-router `origin`), which takes a new app build, so until then they show it as
// "Coming soon" among the other ways instead of the field
const importHere = Platform.OS === 'web';

export default function AddRecipeScreen() {
  const { t } = useLanguage();

  const rows = (
    <ListGroup>
      <ListRow
        icon={PencilLineIcon}
        title={t('add.writeTitle')}
        description={t('add.writeDescription')}
        onPress={() => router.replace('/recipe/new')}
        accessory="chevron"
      />
      <ListRow icon={CameraIcon} title={t('add.photoTitle')} description={t('add.photoDescription')} disabled badge={t('add.soon')} accessory="chevron" />
      {importHere ? null : (
        <ListRow icon={LinkIcon} title={t('add.linkTitle')} description={t('add.linkDescription')} disabled badge={t('add.soon')} accessory="chevron" />
      )}
    </ListGroup>
  );

  return (
    <Screen keyboardShouldPersistTaps="handled">
      <PageHeader title={t('add.title')} />
      {importHere ? (
        // Writing it yourself and the photo first, then "or" and the link to paste and import right here
        <View style={styles.blocks}>
          {rows}
          <Divider label={t('add.or')} />
          <LinkImportField />
        </View>
      ) : (
        rows
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
});
