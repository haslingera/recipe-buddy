import { Platform } from 'react-native';

import { ListGroup, ListRow, PasteButton, Sheet, Text } from '@/components/ui';
import { CameraIcon, ClipboardTextIcon, FileTextIcon, ImageIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { pagePhotoFromPasted, pastesWithSystemButton, readCopiedPicture } from '@/lib/copiedPicture';
import { pickPageFiles } from '@/lib/pageFiles';
import type { ImportPage, PdfTooBig } from '@/lib/pageFileRules';
import { pickPagePhotos } from '@/lib/pagePhotos';
import { canTakePhoto, type PhotoSource } from '@/lib/photoPicker';

type Props = {
  /** How many photos may still be added. */
  limit: number;
  /** The bytes of the PDFs already on the page: together they stay within 10 MB. */
  pdfBytes?: number;
  /** A picture is copied: offer to paste it (asked before the sheet opens, so the row is there from its first frame). */
  copied?: boolean;
  onClose: () => void;
  /** Photos or PDFs were picked, in order; `tooBig` if a PDF was left out for its size. */
  onPicked: (photos: ImportPage[], tooBig?: PdfTooBig) => void;
  /** Picking failed: the message to show. */
  onError: (message: string) => void;
};

/**
 * Where photos of a recipe come from: the camera, several at once from the library, a file (a PDF, or an image in
 * Files), or a picture that was copied. Like the cover photo's sheet.
 */
export function PagePhotoSheet({ limit, pdfBytes = 0, copied = false, onClose, onPicked, onError }: Props) {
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

  async function pickFiles() {
    onClose();
    if (Platform.OS === 'ios') await new Promise((done) => setTimeout(done, 300));
    try {
      const result = await pickPageFiles(limit, pdfBytes);
      if (result === 'cancelled') return;
      if (result.pages.length) onPicked(result.pages, result.tooBig);
      else if (result.tooBig) onError(t(result.tooBig === 'one' ? 'importPhoto.pdfTooBig' : 'importPhoto.pdfsTooBig'));
    } catch {
      onError(t('form.photoFailed'));
    }
  }

  /** The picture iOS's Paste button handed over, or null to read it from the clipboard (Android, iOS before 16). */
  async function paste(given: string | null) {
    onClose();
    try {
      const data = given ?? (await readCopiedPicture());
      if (data === null) onError(t('form.photoPasteGone'));
      else onPicked([await pagePhotoFromPasted(data)]);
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
        <ListRow icon={FileTextIcon} title={t('importPhoto.chooseFile')} description={t('importPhoto.chooseFileHint')} onPress={() => void pickFiles()} />
        {copied ? <PastePictureRow onPaste={paste} /> : null}
      </ListGroup>
    </Sheet>
  );
}

/**
 * "Paste picture · The one you copied", in a photo sheet while a picture is copied. On iOS 16 and later only Apple's
 * Paste button at its end takes the press (no "Allow Paste?"); elsewhere the row itself, and the picture is read then.
 */
export function PastePictureRow({ onPaste }: { onPaste: (given: string | null) => void }) {
  const { t } = useLanguage();
  return (
    <ListRow
      icon={ClipboardTextIcon}
      title={t('form.photoPasteRow')}
      description={t('form.photoPasteRowDescription')}
      onPress={pastesWithSystemButton ? undefined : () => onPaste(null)}
      trailing={pastesWithSystemButton ? <PasteButton kind="image" onPaste={onPaste} /> : undefined}
    />
  );
}
