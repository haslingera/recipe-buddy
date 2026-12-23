import { useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';

import { Button, Sheet, Text, TextField } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { spacing } from '@/theme';
import type { Cookbook, CookbookInput } from '@/types/recipe';

type Props = {
  /** The cookbook to edit; without one the sheet makes a new one. */
  cookbook?: Cookbook;
  /** The name a new one starts with, e.g. what was searched for and not found. */
  initialName?: string;
  onSave: (input: CookbookInput) => Promise<void> | void;
  onClose: () => void;
};

const maxName = 60;

/** A cookbook's name and the one line about it, for a new one or to edit. */
export function CookbookSheet({ cookbook, initialName = '', onSave, onClose }: Props) {
  const { t } = useLanguage();
  const [name, setName] = useState(cookbook?.name ?? initialName.slice(0, maxName));
  const [description, setDescription] = useState(cookbook?.description ?? '');
  const [missing, setMissing] = useState(false);
  // Saved on the device, which takes no noticeable time and syncs later, so the sheet shows no wait; this only
  // keeps a second press from doing it twice
  const pressed = useRef(false);

  async function save() {
    if (pressed.current) return;
    if (!name.trim()) {
      setMissing(true);
      return;
    }
    pressed.current = true;
    // The keyboard goes first: a new cookbook opens its page while the sheet is still leaving, and a field still
    // focused in the sheet then brought the keyboard back for a moment on Android (it flickered)
    Keyboard.dismiss();
    await onSave({ name: name.trim(), description: description.trim() || null });
    onClose();
  }

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="heading">{cookbook ? t('cookbooks.editTitle') : t('cookbooks.newTitle')}</Text>
      <View style={styles.fields}>
        <TextField
          label={t('cookbooks.name')}
          placeholder={t('cookbooks.namePlaceholder')}
          value={name}
          onChangeText={(text) => {
            setName(text);
            setMissing(false);
          }}
          maxLength={maxName}
          autoFocus={!cookbook}
          error={missing ? t('cookbooks.nameMissing') : null}
          onEnter={save}
        />
        <TextField
          label={`${t('cookbooks.about')} ${t('cookbooks.optional')}`}
          hint={t('cookbooks.aboutHint')}
          value={description}
          onChangeText={setDescription}
          maxLength={140}
          onEnter={save}
        />
      </View>
      <Button label={cookbook ? t('cookbooks.save') : t('cookbooks.create')} onPress={save} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fields: { gap: spacing.l },
});
