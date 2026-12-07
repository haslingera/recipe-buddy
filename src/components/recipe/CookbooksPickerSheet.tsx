import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { Button, CheckRow, ListGroup, ListRow, Sheet, Text } from '@/components/ui';
import { PlusIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { labelGap, spacing } from '@/theme';
import type { Cookbook } from '@/types/recipe';

type Props = {
  cookbooks: Cookbook[];
  /** The ones the recipe is in now (with several recipes: the ones all of them are in). */
  selected: string[];
  /** With several recipes: the ones only some of them are in, shown with a dash until ticked or unticked. */
  mixed?: string[];
  /** Several recipes at once (selected in a list): named in the heading. */
  count?: number;
  /** Every tick, with the cookbooks ticked now and the one that changed. */
  onChange: (cookbookIds: string[], changed: { id: string; on: boolean }) => void;
  /** Opens the sheet for a new cookbook (which the recipe then goes into). */
  onNew: () => void;
  onClose: () => void;
};

/** Which cookbooks a recipe is in, ticked like the ingredients; each tick is saved at once. */
export function CookbooksPickerSheet({ cookbooks, selected, mixed = [], count = 1, onChange, onNew, onClose }: Props) {
  const { t } = useLanguage();
  const [ticked, setTicked] = useState(selected);
  const [partly, setPartly] = useState(mixed);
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
    setPartly((current) => current.filter((other) => other !== id));
    onChange(next, { id, on });
  };

  return (
    <Sheet onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.heading}>
        <Text variant="heading">{count > 1 ? t('select.cookbooksTitle', { count }) : t('cookbooks.addTo')}</Text>
        {partly.length ? <Text variant="hint">{t('select.cookbooksHint')}</Text> : null}
      </View>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.lists}>
        {cookbooks.length ? (
          <View>
            {cookbooks.map((cookbook) => (
              <CheckRow
                key={cookbook.id}
                label={cookbook.name}
                checked={ticked.includes(cookbook.id)}
                mixed={partly.includes(cookbook.id)}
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
  heading: { gap: labelGap },
  scroll: { flexGrow: 0 },
  lists: { gap: spacing.l },
});
