import * as Crypto from 'expo-crypto';
import { router, useIsFocused, useLocalSearchParams } from 'expo-router';
import { useEffect, useEffectEvent, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { PagePhotoSheet } from '@/components/recipe/PagePhotoSheet';
import { Button, Field, PageHeader, PhotoTiles, PhotoViewer, Screen, Text, useCompact, SheetPresence, usePastedImages, usePasteShortcut } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { useHasTouch } from '@/components/ui/interaction';
import { useRecipeRepository } from '@/db';
import { useLanguage } from '@/i18n';
import { useAccount } from '@/lib/account';
import { hasCopiedPicture } from '@/lib/copiedPicture';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { pagesFromFiles, pickPageFiles } from '@/lib/pageFiles';
import { isPdfFile } from '@/lib/pageFileRules';
import { canTakePhoto } from '@/lib/photoPicker';
import { allTags } from '@/lib/tags';
import { clearPendingPhotos, importFromPhotos, maxPhotos, readPendingPhotos, readPendingTooBig, type ImportPage, type PdfTooBig, type PhotoImportProblem } from '@/lib/photoImport';
import { spacing } from '@/theme';

type PagePhoto = { key: string; source: string; pdf?: { name: string; size: number } };

const withKeys = (photos: ImportPage[]): PagePhoto[] => photos.map(({ uri, pdf }) => ({ key: Crypto.randomUUID(), source: uri, pdf }));

/** A PDF's name as its tile shows it: the tile already says it is a PDF. */
const withoutPdfEnding = (name: string) => name.replace(/\.pdf$/i, '') || name;

/** What the page takes from a drop or a paste: photos and PDFs. */
const isPage = (file: File) => file.type.startsWith('image/') || isPdfFile(file);

/**
 * Reading a recipe from photos and PDFs: the pages picked on the Add page in order, more to add or remove, and "Read recipe",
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
  // The photo sheet, and whether a picture is copied to offer it (asked before it opens)
  const [choosing, setChoosing] = useState<{ copied: boolean } | null>(null);
  // Opened by images shared to the app (src/app/add.tsx): read at once, as a shared link is, so it starts busy
  const { read: readNow } = useLocalSearchParams<{ read?: string }>();
  const [busy, setBusy] = useState(readNow === '1');
  const [problem, setProblem] = useState<PhotoImportProblem | null>(null);
  // Switched to reading, or to nothing found, from the dev panel or the screen atlas (src/lib/knobs.ts)
  const knobs = useKnobs('fromPhoto');
  useOnKnob(knobs.reading, (value) => {
    setBusy(value === 'busy');
    setProblem(value === 'noRecipe' ? 'no_recipe_in_photo' : null);
  });
  const signedIn = useAccount().status === 'signedIn';
  // What it says when a PDF was left out for its size: too big on its own, or with the PDFs already there
  const tooBigMessage = (tooBig: PdfTooBig) => (tooBig === 'one' ? t('importPhoto.pdfTooBig') : tooBig === 'together' ? t('importPhoto.pdfsTooBig') : null);
  const [pickError, setPickError] = useState<string | null>(() => tooBigMessage(readPendingTooBig()));
  // Switched to a paste that found the page full
  useOnKnob(knobs.pasted, (value) => setPickError(value === 'full' ? t('importPhoto.full', { n: maxPhotos }) : value === 'pdfTooBig' ? t('importPhoto.pdfTooBig') : null));
  // The page opened large (docs/mocks/photo-viewer.html), also while reading; switched open on the second page from the
  // dev panel or the screen atlas. A PDF doesn't open, so the viewer shows only the photos; `viewing` counts those.
  const [viewing, setViewing] = useState<number | null>(null);
  const pictures = photos.filter((photo) => !photo.pdf);
  const pdfBytes = photos.reduce((sum, photo) => sum + (photo.pdf?.size ?? 0), 0);
  useOnKnob(knobs.viewer, (value) => setViewing(value === 'viewing' ? Math.min(1, pictures.length - 1) : null));

  function add(picked: ImportPage[], tooBig: PdfTooBig = null) {
    setProblem(null);
    // More than fit (only pasting and dropping can bring them): the rest are left out, and the page says why
    setPickError(tooBigMessage(tooBig) ?? (photos.length + picked.length > maxPhotos ? t('importPhoto.full', { n: maxPhotos }) : null));
    setPhotos((current) => [...current, ...withKeys(picked)].slice(0, maxPhotos));
  }

  /** Dropped or pasted files: as many as fit are taken, so "full" is said for the rest. */
  function addFiles(files: File[]) {
    const { pages, tooBig } = pagesFromFiles(files, maxPhotos, pdfBytes);
    if (pages.length) add(pages, tooBig);
    else if (tooBig) setPickError(tooBigMessage(tooBig));
  }

  function choose() {
    // A browser with a mouse would offer only the library (no camera, no paste row): its file picker opens at once,
    // straight from the press as the browser needs
    if (Platform.OS === 'web' && !canTakePhoto) void pickAtOnce();
    else void hasCopiedPicture().then((copied) => setChoosing({ copied }));
  }

  async function pickAtOnce() {
    try {
      const result = await pickPageFiles(maxPhotos - photos.length, pdfBytes);
      if (result === 'cancelled') return;
      if (result.pages.length) add(result.pages, result.tooBig);
      else if (result.tooBig) setPickError(tooBigMessage(result.tooBig));
    } catch {
      setPickError(t('form.photoFailed'));
    }
  }

  // On a computer a pasted picture becomes the next page
  const focused = useIsFocused();
  const pasteShortcut = usePasteShortcut(t('form.pasteKey'));
  usePastedImages(addFiles, focused && choosing === null && !busy && viewing === null, isPage);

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
      photos.map((photo) => ({ uri: photo.source, pdf: photo.pdf })),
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
        ? `${t('importPhoto.hint')} ${pasteShortcut ? t('importPhoto.pasteHint', { key: pasteShortcut }) : t('importPhoto.dropHint')}`
        : t('importPhoto.hint');

  return (
    <Screen header={{ steps: trail }} above={<PageHeader introduced title={t('importPhoto.title')} />}>
      <View style={styles.blocks}>
        <Text>{t('importPhoto.intro')}</Text>
        <Field label={t('importPhoto.photos')} error={fieldError}>
          <PhotoTiles
            photos={photos.map((photo) => (photo.pdf ? { ...photo, document: { name: withoutPdfEnding(photo.pdf.name), kind: t('importPhoto.pdfKind') } } : photo))}
            photoLabel={(n) => t('importPhoto.photoLabel', { n })}
            documentLabel={(n, name) => t('importPhoto.pdfLabel', { n, name })}
            removeLabel={(n) => t('importPhoto.remove', { n })}
            addLabel={t('importPhoto.add')}
            max={maxPhotos}
            onAdd={busy ? undefined : choose}
            onRemove={
              busy
                ? undefined
                : (index) => {
                    setProblem(null);
                    setPickError(null);
                    setPhotos((current) => current.filter((_, at) => at !== index));
                  }
            }
            onDropFiles={busy ? undefined : addFiles}
            acceptDrop={isPage}
            viewHint={t('photoViewer.openHint')}
            onView={(index) => setViewing(pictures.indexOf(photos[index]))}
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
      {viewing !== null && pictures[viewing] ? (
        <PhotoViewer
          photos={pictures}
          index={viewing}
          // Numbered as on the tiles, PDFs included
          caption={(index) => t('photoViewer.page', { n: photos.indexOf(pictures[index]) + 1, count: photos.length })}
          photoLabel={(index) => t('importPhoto.photoLabel', { n: photos.indexOf(pictures[index]) + 1 })}
          closeLabel={t('common.close')}
          previousLabel={t('photoViewer.previous')}
          nextLabel={t('photoViewer.next')}
          still={knobs.viewer !== undefined}
          onClose={() => setViewing(null)}
        />
      ) : null}
      <SheetPresence>
        {choosing ? (
          <PagePhotoSheet
            limit={maxPhotos - photos.length}
            pdfBytes={pdfBytes}
            copied={choosing.copied}
            onClose={() => setChoosing(null)}
            onPicked={add}
            onError={setPickError}
          />
        ) : null}
      </SheetPresence>
    </Screen>
  );
}

const styles = StyleSheet.create({
  blocks: { gap: spacing.xl },
  action: { gap: spacing.m },
});
