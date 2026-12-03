import { Platform } from 'react-native';

import { ListGroup, ListRow, Sheet, Text } from '@/components/ui';
import { CameraIcon, ImageIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { pickPagePhotos } from '@/lib/pagePhotos';
import { canTakePhoto, type PhotoSource } from '@/lib/photoPicker';

type Props = {
  /** How many photos may still be added. */
  limit: number;
  onClose: () => void;
  /** Photos were picked, in order. */
  onPicked: (photos: { uri: string }[]) => void;
  /** Picking failed: the message to show. */
  onError: (message: string) => void;
};

/** Where photos of a recipe come from: the camera, or several at once from the library. Like the cover photo's sheet. */
export function PagePhotoSheet({ limit, onClose, onPicked, onError }: Props) {
  const { t } = useLanguage();

  async function pick(source: PhotoSource) {
    onClose();
    // iOS drops a picker presented while the sheet is still closing, so wait for the fade-out. The web must not wait:
    // its file picker only opens straight from a tap.
    if (Platform.OS === 'ios') await new Promise((done) => setTimeout(done, 300));
    try {
      const result = await pickPagePhotos(source, limit);
      if (result === 'denied') onError(t('form.photoDenied'));
      else if (result !== 'cancelled') onPicked(result);
    } catch {
      onError(t('form.photoFailed'));
    }
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="heading">{t('importPhoto.sheetTitle')}</Text>
      <ListGroup>
        {canTakePhoto ? <ListRow icon={CameraIcon} title={t('importPhoto.take')} onPress={() => pick('camera')} /> : null}
        <ListRow icon={ImageIcon} title={limit > 1 ? t('importPhoto.choose') : t('form.photoChoose')} onPress={() => pick('library')} />
      </ListGroup>
    </Sheet>
  );
}
