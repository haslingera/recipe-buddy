import { useRef, useState, type ComponentRef } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Field, ListGroup, ListRow, PhotoField, PhotoViewer, Sheet, Text, SheetPresence } from '@/components/ui';
import { CameraIcon, ImageIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { photoAspectRatio } from '@/theme';
import { canTakePhoto, photoFromFile, pickPhoto, type PhotoSource } from '@/lib/photoPicker';

type Props = {
  /** The photo to show, or null for none. */
  source: string | null;
  /** The recipe's title, for describing the photo to screen readers. */
  title: string;
  /** A photo was picked: its file, already cropped to 4:3. Not saved yet. */
  onPicked: (uri: string) => void;
  onRemove: () => void;
  /** As tall as the container it is in (the form's wide layout) instead of a low banner. */
  fill?: boolean;
};

/**
 * The cover photo of the recipe form: tap to choose between camera and library, then the photo shows with its buttons
 * (change, remove), and a tap on the photo itself opens it large.
 */
export function CoverPhotoField({ source, title, onPicked, onRemove, fill = false }: Props) {
  const { t } = useLanguage();
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The photo opened large; the atlas can show it open (docs/mocks/photo-viewer.html)
  const [viewing, setViewing] = useState(() => atlasScene('photo'));
  const photoView = useRef<ComponentRef<typeof View> | null>(null);
  const shownTitle = title.trim() || t('form.newTitle');

  async function pick(kind: PhotoSource) {
    setChoosing(false);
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

  async function dropped(file: File) {
    setError(null);
    try {
      onPicked((await photoFromFile(file)).uri);
    } catch {
      setError(t('form.photoFailed'));
    }
  }

  return (
    <Field label={t('form.photo')} hint={t('form.optionalHint')} style={fill && styles.fill}>
      <PhotoField
        source={source}
        photoLabel={t('detail.photoAlt', { title: shownTitle })}
        addLabel={t('form.photoAdd')}
        changeLabel={t('form.photoChange')}
        removeLabel={t('form.photoRemove')}
        dropLabel={t('form.photoDrop')}
        onPick={() => setChoosing(true)}
        viewHint={t('photoViewer.openHint')}
        onView={(view) => {
          photoView.current = view;
          setViewing(true);
        }}
        onRemove={onRemove}
        onDropFile={dropped}
        fill={fill}
      />
      {error ? <Text variant="error">{error}</Text> : null}
      {viewing && source ? (
        <PhotoViewer
          photos={[{ key: 'cover', source, ratio: photoAspectRatio }]}
          index={0}
          caption={() => shownTitle}
          photoLabel={() => t('detail.photoAlt', { title: shownTitle })}
          origin={() => photoView.current}
          closeLabel={t('common.close')}
          previousLabel={t('photoViewer.previous')}
          nextLabel={t('photoViewer.next')}
          still={atlasScene('photo')}
          onClose={() => setViewing(false)}
        />
      ) : null}
      <SheetPresence>
        {choosing ? (
          <Sheet onClose={() => setChoosing(false)} closeLabel={t('common.close')}>
            <Text variant="heading">{t('form.photoSheetTitle')}</Text>
            <ListGroup>
              {canTakePhoto ? <ListRow icon={CameraIcon} title={t('form.photoTake')} onPress={() => pick('camera')} /> : null}
              <ListRow icon={ImageIcon} title={t('form.photoChoose')} onPress={() => pick('library')} />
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
