import * as Crypto from 'expo-crypto';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { PagePhotoSheet } from '@/components/recipe/PagePhotoSheet';
import { Button, Field, PageHeader, PhotoTiles, PhotoViewer, Screen, Text, useCompact, SheetPresence } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { useHasTouch } from '@/components/ui/interaction';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { atlasScene } from '@/lib/atlas/frame';
import { pagePhotosFromFiles } from '@/lib/pagePhotos';
import { allTags } from '@/lib/tags';
import { clearPendingPhotos, importFromPhotos, maxPhotos, readPendingPhotos, type PhotoImportProblem } from '@/lib/photoImport';
import { spacing } from '@/theme';

type PagePhoto = { key: string; source: string };

const withKeys = (photos: { uri: string }[]): PagePhoto[] => photos.map(({ uri }) => ({ key: Crypto.randomUUID(), source: uri }));

/**
 * Reading a recipe from photos: the photos picked on the Add page in order, more to add or remove, and "Read recipe",
 * which opens the recipe in the form as a draft (`/recipe/new?from=photo`).
 */
export default function FromPhotoScreen() {
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('importPhoto.title'));
  const repository = useRecipeRepository();
  const compact = useCompact();
  const hasTouch = useHasTouch();
  const [photos, setPhotos] = useState<PagePhoto[]>(() => withKeys(readPendingPhotos()));
  useEffect(() => clearPendingPhotos, []);
  const [choosing, setChoosing] = useState(false);
  // Opened by images shared to the app (src/app/add.tsx): read at once, as a shared link is, so it starts busy
  const { read: readNow } = useLocalSearchParams<{ read?: string }>();
  // The screen atlas can open it reading or with nothing found (see src/lib/atlas/frame.web.ts)
  const [busy, setBusy] = useState(() => atlasScene('photoReading') || readNow === '1');
  const [problem, setProblem] = useState<PhotoImportProblem | null>(() => (atlasScene('photoNoRecipe') ? 'no_recipe_in_photo' : null));
  const signedIn = useAccount().status === 'signedIn';
  const [pickError, setPickError] = useState<string | null>(null);
  // The page opened large (docs/mocks/photo-viewer.html), also while reading; the atlas can show the second one open
  const [viewing, setViewing] = useState<number | null>(() => (atlasScene('photo') ? Math.min(1, photos.length - 1) : null));
  const tileView = useRef<((index: number) => ComponentRef<typeof View> | null) | null>(null);

  function add(picked: { uri: string }[]) {
    setProblem(null);
    setPickError(null);
    setPhotos((current) => [...current, ...withKeys(picked)].slice(0, maxPhotos));
  }

  async function read() {
    if (busy || photos.length === 0) return;
    setBusy(true);
    setProblem(null);
    setPickError(null);
    await readPhotos();
  }

  /** Reads the photos; the page is already busy. */
  async function readPhotos() {
    const result = await importFromPhotos(
      photos.map((photo) => photo.source),
      allTags(await repository.list()),
    );
    if (result) {
      setBusy(false);
      setProblem(result);
      return;
    }
    // In place of this page, so the saved recipe's back button leads to the list
    router.replace('/recipe/new?from=photo');
  }

  const readShared = useEffectEvent(() => void readPhotos());
  useEffect(() => {
    if (readNow === '1') readShared();
  }, [readNow]);

  // Nothing on the photos is a problem with the photos, so it shows beside their label; the rest under the button
  const fieldError = problem === 'no_recipe_in_photo' ? t('importPhoto.errorNoRecipe') : null;
  const message =
    problem === 'offline'
      ? t('importLink.errorOffline')
      : problem === 'unreadable' || problem === 'invalid_photos'
        ? t('importPhoto.errorUnreadable')
        : problem === 'unavailable'
          ? t('importPhoto.errorUnavailable')
          : problem === 'limit'
            ? signedIn
              ? t('importLink.errorLimitSignedIn')
              : t('importLink.errorLimit')
            : pickError;
  const canDrop = Platform.OS === 'web' && !hasTouch;
  const note = busy
    ? t('importPhoto.readingHint')
    : fieldError
      ? t('importPhoto.errorNoRecipeHint')
      : canDrop
        ? `${t('importPhoto.hint')} ${t('importPhoto.dropHint')}`
        : t('importPhoto.hint');

  return (
    <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('importPhoto.title')} />}>
      <View style={styles.blocks}>
        <Text>{t('importPhoto.intro')}</Text>
        <Field label={t('importPhoto.photos')} error={fieldError}>
          <PhotoTiles
            photos={photos}
            photoLabel={(n) => t('importPhoto.photoLabel', { n })}
            removeLabel={(n) => t('importPhoto.remove', { n })}
            addLabel={t('importPhoto.add')}
            max={maxPhotos}
            onAdd={busy ? undefined : () => setChoosing(true)}
            onRemove={
              busy
                ? undefined
                : (index) => {
                    setProblem(null);
                    setPhotos((current) => current.filter((_, at) => at !== index));
                  }
            }
            onDropFiles={busy ? undefined : (files) => add(pagePhotosFromFiles(files))}
            viewHint={t('photoViewer.openHint')}
            onView={(index, view) => {
              tileView.current = view;
              setViewing(index);
            }}
          />
          <Text variant="hint">{note}</Text>
        </Field>
        <View style={styles.action}>
          <Button
            label={busy ? t('importPhoto.reading') : t('importPhoto.submit')}
            busy={busy}
            disabled={photos.length === 0}
            onPress={read}
            fit={!compact}
          />
          {message ? (
            <Text variant="error" accessibilityLiveRegion="polite">
              {message}
            </Text>
          ) : null}
        </View>
      </View>
      {viewing !== null && photos[viewing] ? (
        <PhotoViewer
          photos={photos}
          index={viewing}
          caption={(index) => t('photoViewer.page', { n: index + 1, count: photos.length })}
          photoLabel={(index) => t('importPhoto.photoLabel', { n: index + 1 })}
          origin={(index) => tileView.current?.(index) ?? null}
          closeLabel={t('common.close')}
          previousLabel={t('photoViewer.previous')}
          nextLabel={t('photoViewer.next')}
          still={atlasScene('photo')}
          onClose={() => setViewing(null)}
        />
      ) : null}
      <SheetPresence>
        {choosing ? (
          <PagePhotoSheet limit={maxPhotos - photos.length} onClose={() => setChoosing(false)} onPicked={add} onError={setPickError} />
        ) : null}
      </SheetPresence>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  action: { gap: spacing.m },
});
