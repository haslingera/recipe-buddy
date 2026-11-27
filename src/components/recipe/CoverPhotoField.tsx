import { Camera, Image as ImageIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { ListGroup, ListRow, PhotoField, Sheet, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { canTakePhoto, pickPhoto, type PhotoSource } from '@/lib/photoPicker';
import { spacing } from '@/theme';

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

/** The cover photo of the recipe form: tap to choose between camera and library, then the photo shows with its buttons. */
export function CoverPhotoField({ source, title, onPicked, onRemove, fill = false }: Props) {
  const { t } = useLanguage();
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  return (
    <View style={[styles.field, fill && styles.fill]}>
      <View style={styles.label}>
        <Text variant="label">{t('form.photo')}</Text>
        <Text variant="hint">{t('form.optionalHint')}</Text>
      </View>
      <PhotoField
        source={source}
        photoLabel={t('detail.photoAlt', { title: title.trim() || t('form.newTitle') })}
        addLabel={t('form.photoAdd')}
        changeLabel={t('form.photoChange')}
        removeLabel={t('form.photoRemove')}
        onPick={() => setChoosing(true)}
        onRemove={onRemove}
        fill={fill}
      />
      {error ? <Text variant="error">{error}</Text> : null}
      {choosing ? (
        <Sheet onClose={() => setChoosing(false)} closeLabel={t('common.close')}>
          <Text variant="heading">{t('form.photoSheetTitle')}</Text>
          <ListGroup>
            {canTakePhoto ? <ListRow icon={Camera} title={t('form.photoTake')} onPress={() => pick('camera')} /> : null}
            <ListRow icon={ImageIcon} title={t('form.photoChoose')} onPress={() => pick('library')} />
          </ListGroup>
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.s },
  fill: { flex: 1 },
  label: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.s },
});
