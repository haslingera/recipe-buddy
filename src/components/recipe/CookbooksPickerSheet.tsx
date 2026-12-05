import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, CheckRow, ListGroup, ListRow, Sheet, Text } from '@/components/ui';
import { PlusIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { spacing } from '@/theme';
import type { Cookbook } from '@/types/recipe';

type Props = {
  cookbooks: Cookbook[];
  /** The ones the recipe is in now. */
  selected: string[];
  onChange: (cookbookIds: string[]) => void;
  /** Opens the sheet for a new cookbook (which the recipe then goes into). */
  onNew: () => void;
  onClose: () => void;
};

/** Which cookbooks a recipe is in, ticked like the ingredients; each tick is saved at once. */
export function CookbooksPickerSheet({ cookbooks, selected, onChange, onNew, onClose }: Props) {
  const { t } = useLanguage();
  const [ticked, setTicked] = useState(selected);
  // A cookbook just made for the recipe arrives a moment after the sheet opens again
  const selectedKey = selected.join();
  const [seenKey, setSeenKey] = useState(selectedKey);
  if (seenKey !== selectedKey) {
    setSeenKey(selectedKey);
    setTicked(selected);
  }

  const toggle = (id: string, on: boolean) => {
    const next = on ? [...ticked, id] : ticked.filter((other) => other !== id);
    setTicked(next);
    onChange(next);
  };

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <Text variant="heading">{t('cookbooks.addTo')}</Text>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.lists}>
        {cookbooks.length ? (
          <View>
            {cookbooks.map((cookbook) => (
              <CheckRow
                key={cookbook.id}
                label={cookbook.name}
                checked={ticked.includes(cookbook.id)}
                done={false}
                onChange={(on) => toggle(cookbook.id, on)}
              />
            ))}
          </View>
        ) : null}
        <ListGroup>
          <ListRow
            icon={PlusIcon}
            iconColor="green"
            title={t('cookbooks.new')}
            onPress={() => {
              onClose();
              onNew();
            }}
          />
        </ListGroup>
      </ScrollView>
      <Button label={t('cookbooks.done')} onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  scroll: { flexGrow: 0 },
  lists: { gap: spacing.l },
});
