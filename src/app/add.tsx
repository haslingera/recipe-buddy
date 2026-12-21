import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LinkImportField } from '@/components/recipe/LinkImportField';
import { PagePhotoSheet } from '@/components/recipe/PagePhotoSheet';
import { Divider, ListGroup, ListRow, PageHeader, Screen, Text, SheetPresence, usePastedImages, usePasteShortcut } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { CameraIcon, PencilLineIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { hasCopiedPicture } from '@/lib/copiedPicture';
import { pagePhotosFromFiles } from '@/lib/pagePhotos';
import { maxPhotos, setPendingPhotos } from '@/lib/photoImport';
import { sharedPhotos, takeSharedPhotos } from '@/lib/sharedLink';
import { spacing } from '@/theme';

// The link and photo imports run on our server (src/app/import+api.ts, import-photos+api.ts). The web app is served from
// there; the iOS and Android apps reach it through the expo-router `origin` in app.json.
export default function AddRecipeScreen() {
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('add.title'));
  // The photo sheet, and whether a picture is copied to offer it (asked before it opens). The atlas can open it offering one
  const [choosing, setChoosing] = useState<{ copied: boolean } | null>(() => (atlasScene('pasteSheet') ? { copied: true } : null));
  const [photoError, setPhotoError] = useState<string | null>(null);
  // While the link field reads a link, a pasted picture must not take the page away from under it
  const [readingLink, setReadingLink] = useState(false);
  // Opened by a share from another app (src/app/+native-intent.ts): the link is read at once
  const { shared } = useLocalSearchParams<{ shared?: string }>();
  // Images shared to the app (Chrome's long screenshot of a recipe page) go to the photo import, read at once
  const [sharingPhotos] = useState(() => (shared ? sharedPhotos(shared) : false));
  const tookPhotos = useEffectEvent((uris: string[]) => {
    if (uris.length === 0) {
      setPhotoError(t('importPhoto.errorUnreadable'));
      return;
    }
    setPendingPhotos(uris.map((uri) => ({ uri })));
    router.replace('/from-photo?read=1');
  });
  useEffect(() => {
    if (sharingPhotos) void takeSharedPhotos().then(tookPhotos);
  }, [sharingPhotos]);

  async function choosePhotos() {
    setPhotoError(null);
    setChoosing({ copied: await hasCopiedPicture() });
  }

  function takePhotos(photos: { uri: string }[]) {
    setPendingPhotos(photos);
    // In place of the Add page, like "Write it yourself", so the saved recipe's back button leads to the list
    router.replace('/from-photo');
  }

  // On a computer a picture pasted anywhere on the page goes to the photo import, as if it had been chosen
  const focused = useIsFocused();
  const pasteShortcut = usePasteShortcut(t('form.pasteKey'));
  usePastedImages((files) => takePhotos(pagePhotosFromFiles(files.slice(0, maxPhotos))), focused && choosing === null && !readingLink);

  return (
    <Screen keyboardShouldPersistTaps="handled" header={{ steps: trail }} above={<PageHeader introduced title={t('add.title')} />}>
      {/* Writing it yourself and the photo first, then "or" and the link to paste and import right here */}
      <View style={styles.blocks}>
        <View style={styles.rows}>
          <ListGroup>
            <ListRow
              icon={PencilLineIcon}
              title={t('add.writeTitle')}
              description={t('add.writeDescription')}
              onPress={() => router.replace('/recipe/new')}
              accessory="chevron"
            />
            <ListRow
              icon={CameraIcon}
              title={t('add.photoTitle')}
              description={t('add.photoDescription')}
              onPress={() => void choosePhotos()}
              accessory="chevron"
              shortcut={pasteShortcut}
            />
          </ListGroup>
          {photoError ? <Text variant="error">{photoError}</Text> : null}
        </View>
        <Divider label={t('add.or')} />
        <LinkImportField
          key={shared}
          copied
          shared={shared}
          onTakePhotos={() => void choosePhotos()}
          onBusyChange={setReadingLink}
        />
      </View>
      <SheetPresence>
        {choosing ? (
          <PagePhotoSheet limit={maxPhotos} copied={choosing.copied} onClose={() => setChoosing(null)} onError={setPhotoError} onPicked={takePhotos} />
        ) : null}
      </SheetPresence>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  rows: { gap: spacing.m },
});
