import { useIsFocused } from 'expo-router';
import { useState } from 'react';
import { Keyboard, Platform, StyleSheet } from 'react-native';

import { Field, ListGroup, ListRow, PhotoField, PhotoViewer, Sheet, Text, SheetPresence, usePastedImages, usePasteShortcut } from '@/components/ui';
import { CameraIcon, ImageIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { useKnobs, useOnKnob } from '@/lib/knobs';
import { coverFromPasted, hasCopiedPicture, readCopiedPicture } from '@/lib/copiedPicture';
import { photoAspectRatio } from '@/theme';
import { canTakePhoto, photoFromFile, pickPhoto, type PhotoSource } from '@/lib/photoPicker';

import { PastePictureRow } from './PagePhotoSheet';

type Props = {
  /** The photo to show, or null for none. */
  source: string | null;
  /** The recipe's title, for describing the photo to screen readers. */
  title: string;
  /**
   * A photo was picked: its file, already cropped to 4:3. Not saved yet. `pasted` when it came by the keyboard on a
   * computer, where the form offers to undo a cover it replaced (on a phone that was asked for through Change).
   */
  onPicked: (uri: string, pasted?: boolean) => void;
  onRemove: () => void;
  /** As tall as the container it is in (the form's wide layout) instead of a low banner. */
  fill?: boolean;
  /** Whether another sheet of the form is open over it, asked as a picture is pasted: it is not for the cover then. */
  covered?: () => boolean;
};

/**
 * The cover photo of the recipe form: tap to choose between camera, library and a copied picture, then the photo shows
 * with its buttons (change, remove), and a tap on the photo itself opens it large. On a computer a picture can also be
 * dropped on it or pasted anywhere on the page.
 */
export function CoverPhotoField({ source, title, onPicked, onRemove, fill = false, covered }: Props) {
  const { t } = useLanguage();
  // The sheet, and whether a picture is copied to offer it (asked before it opens)
  const [choosing, setChoosing] = useState<{ copied: boolean } | null>(null);
  // Switched open, offering a copied picture, from the dev panel or the screen atlas (src/lib/knobs.ts)
  const formKnobs = useKnobs('recipeForm');
  useOnKnob(formKnobs.sheet, (value) => setChoosing(value === 'copiedPicture' ? { copied: true } : null));
  const [error, setError] = useState<string | null>(null);
  // The photo opened large (docs/mocks/photo-viewer.html); switched open from the dev panel or the screen atlas
  const [viewing, setViewing] = useState(false);
  useOnKnob(formKnobs.viewer, (value) => setViewing(value === 'viewing'));
  const shownTitle = title.trim() || t('form.newTitle');

  function choose() {
    setError(null);
    // A field was being written in: the choices have nothing to type
    Keyboard.dismiss();
    // A browser with a mouse would offer "Choose photo" alone (no camera, no paste row), so its file picker opens at
    // once, straight from the press as the browser needs
    if (Platform.OS === 'web' && !canTakePhoto) void pick('library');
    else void hasCopiedPicture().then((copied) => setChoosing({ copied }));
  }

  async function pick(kind: PhotoSource) {
    setChoosing(null);
    setError(null);
    // iOS drops a picker presented while the sheet is still closing, so wait for the fade-out. The web must not wait:
    // its file picker only opens straight from a tap.
    if (Platform.OS === 'ios') await new Promise((done) => setTimeout(done, 300));
    try {
      const result = await pickPhoto(kind);
      if (result === 'denied') setError(t('form.photoDenied'));
      else if (result !== 'cancelled') onPicked(result.uri);
    } catch {
      setError(t('form.photoFailed'));
    }
  }

  /** The picture iOS's Paste button handed over, or null to read it from the clipboard (Android, iOS before 16). */
  async function paste(given: string | null) {
    setChoosing(null);
    setError(null);
    try {
      const data = given ?? (await readCopiedPicture());
      if (data === null) setError(t('form.photoPasteGone'));
      else onPicked((await coverFromPasted(data)).uri);
    } catch {
      setError(t('form.photoFailed'));
    }
  }

  async function dropped(file: File, pasted = false) {
    setError(null);
    try {
      onPicked((await photoFromFile(file)).uri, pasted);
    } catch {
      setError(t('form.photoFailed'));
    }
  }

  // On a computer a picture pasted anywhere on the page becomes the cover, cropped like a dropped one
  const focused = useIsFocused();
  const shortcut = usePasteShortcut(t('form.pasteKey'));
  usePastedImages((files) => {
    if (!covered?.()) void dropped(files[0], true);
  }, focused && choosing === null && !viewing);

  return (
    // With a photo, a computer's label says a paste replaces it (empty, the field itself says so)
    <Field
      label={t('form.photo')}
      hint={source !== null && shortcut ? t('form.photoPasteReplace') : t('form.optionalHint')}
      shortcut={source !== null ? shortcut : undefined}
      style={fill && styles.fill}
    >
      <PhotoField
        source={source}
        photoLabel={t('detail.photoAlt', { title: shownTitle })}
        addLabel={t('form.photoAdd')}
        changeLabel={t('form.photoChange')}
        removeLabel={t('form.photoRemove')}
        dropLabel={t('form.photoDrop')}
        onPick={choose}
        viewHint={t('photoViewer.openHint')}
        onView={() => setViewing(true)}
        onRemove={onRemove}
        onDropFile={dropped}
        fill={fill}
        pasteHint={shortcut ? t('form.photoPaste') : undefined}
        shortcut={shortcut}
      />
      {error ? <Text variant="error">{error}</Text> : null}
      {viewing && source ? (
        <PhotoViewer
          photos={[{ key: 'cover', source, ratio: photoAspectRatio }]}
          index={0}
          caption={() => shownTitle}
          photoLabel={() => t('detail.photoAlt', { title: shownTitle })}
          closeLabel={t('common.close')}
          previousLabel={t('photoViewer.previous')}
          nextLabel={t('photoViewer.next')}
          still={formKnobs.viewer !== undefined}
          onClose={() => setViewing(false)}
        />
      ) : null}
      <SheetPresence>
        {choosing ? (
          <Sheet onClose={() => setChoosing(null)} closeLabel={t('common.close')}>
            <Text variant="heading">{t('form.photoSheetTitle')}</Text>
            <ListGroup>
              {canTakePhoto ? <ListRow icon={CameraIcon} title={t('form.photoTake')} onPress={() => pick('camera')} /> : null}
              <ListRow icon={ImageIcon} title={t('form.photoChoose')} onPress={() => pick('library')} />
              {choosing.copied ? <PastePictureRow onPaste={paste} /> : null}
            </ListGroup>
          </Sheet>
        ) : null}
      </SheetPresence>
    </Field>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
});
