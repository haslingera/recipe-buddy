import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { labelGap } from '@/theme';

type Props = {
  /** The notes as they are now; empty or missing for a recipe without any. */
  initial: string | null;
  /** Called with the trimmed text, or null when it is empty (which takes the notes away). */
  onSave: (notes: string | null) => void;
  onClose: () => void;
};

/** Where the person writes what they thought of a recipe and what they changed. */
export function NotesSheet({ initial, onSave, onClose }: Props) {
  const { t } = useLanguage();
  const [text, setText] = useState(initial ?? '');

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      {/* Like a label and its hint */}
      <View style={styles.titles}>
        <Text variant="heading">{t('detail.notes')}</Text>
        <Text variant="hint">{t('detail.notesHint')}</Text>
      </View>
      <TextField
        multiline
        autoFocus
        minLines={5}
        maxLines={12}
        accessibilityLabel={t('detail.notes')}
        placeholder={t('detail.notesPlaceholder')}
        value={text}
        onChangeText={setText}
      />
      <Button label={t('detail.notesSave')} onPress={() => onSave(text.trim() || null)} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  titles: { gap: labelGap },
});
