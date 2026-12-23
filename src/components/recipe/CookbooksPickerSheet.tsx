import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AddButton, Button, CheckRow, checkTextInset, IconButton, rowMarkRoom, Sheet, Text, TextField } from '@/components/ui';
import { MagnifierIcon, XIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { cookbooksInOrder, matchesCookbook, searchWords } from '@/lib/search';
import { labelGap, spacing } from '@/theme';
import type { Cookbook } from '@/types/recipe';

type Props = {
  cookbooks: Cookbook[];
  /** The ones the recipe is in as the sheet opens; from then on the ticks here are what counts (with several recipes: the ones all of them are in). */
  selected: string[];
  /** With several recipes: the ones only some of them are in, shown with a dash until ticked or unticked. */
  mixed?: string[];
  /** Several recipes at once (selected in a list): named in the heading. */
  count?: number;
  /** The cookbook just made from here: it comes first. */
  made?: string | null;
  /** What the search starts with (the screen atlas). */
  initialQuery?: string;
  /** Every tick, with the cookbooks ticked now and the one that changed. */
  onChange: (cookbookIds: string[], changed: { id: string; on: boolean }) => void;
  /** Opens the sheet for a new cookbook (which the recipe then goes into), with the name searched for if none has it. */
  onNew: (name: string) => void;
  onClose: () => void;
};

// A search field helps once the list is longer than a screenful, as in `AddRecipesSheet`
const searchFrom = 6;

/**
 * Which cookbooks a recipe is in, ticked like the ingredients; each tick is saved at once. "New cookbook" is the first
 * line and stays there while the cookbooks scroll under it (spec mock: docs/mocks/cookbook-picker.html).
 */
export function CookbooksPickerSheet({ cookbooks, selected, mixed = [], count = 1, made, initialQuery = '', onChange, onNew, onClose }: Props) {
  const { t } = useLanguage();
  const [ticked, setTicked] = useState(made && !selected.includes(made) ? [...selected, made] : selected);
  const [partly, setPartly] = useState(mixed);
  // What was ticked as the sheet opened: that sets the order, so ticking never moves a row
  const [opened] = useState({ ticked: selected, mixed });
  const [query, setQuery] = useState('');
  // The room the list had with everything in it, kept while searching so the sheet doesn't change its size
  const [room, setRoom] = useState(0);
  // As long as a cookbook's name may be: it can become one
  const name = query.trim().slice(0, 60).trim();
  const shown = useMemo(() => {
    const words = searchWords(query);
    return cookbooksInOrder(cookbooks, opened, made).filter((cookbook) => matchesCookbook(cookbook, words));
  }, [cookbooks, opened, made, query]);
  const searchable = cookbooks.length >= searchFrom || query !== '';
  const nothingFound = name !== '' && shown.length === 0;

  const toggle = (id: string, on: boolean) => {
    const next = on ? [...ticked, id] : ticked.filter((other) => other !== id);
    setTicked(next);
    setPartly((current) => current.filter((other) => other !== id));
    onChange(next, { id, on });
  };

  return (
    <Sheet shrinks onClose={onClose} closeLabel={t('common.close')}>
      <View style={styles.body}>
        <View style={styles.heading}>
          <Text variant="heading">{count > 1 ? t('select.cookbooksTitle', { count }) : t('cookbooks.addTo')}</Text>
          {partly.length ? <Text variant="hint">{t('select.cookbooksHint')}</Text> : null}
        </View>
        {searchable ? (
          <View style={partly.length ? styles.searchUnderHint : styles.search}>
            <TextField
              accessibilityLabel={t('cookbooks.searchAll')}
              placeholder={t('cookbooks.searchAll')}
              icon={MagnifierIcon}
              value={query}
              onChangeText={setQuery}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="search"
              inputMode="search"
              trailing={query ? <IconButton size="small" tone="muted" icon={XIcon} label={t('list.clearSearch')} onPress={() => setQuery('')} /> : undefined}
            />
          </View>
        ) : null}
        <View style={[styles.cookbooks, { marginTop: spacing.l - rowMarkRoom - (searchable ? 0 : partly.length ? spacing.xs : spacing.s) }]}>
          <AddButton
            besideChecks
            label={nothingFound ? t('cookbooks.newNamed', { name }) : t('cookbooks.new')}
            onPress={() => {
              onClose();
              onNew(nothingFound ? name : '');
            }}
          />
          {cookbooks.length ? (
            <View
              style={[styles.room, name !== '' && { height: room || undefined }]}
              onLayout={({ nativeEvent }) => {
                // The most it had: with the keyboard up it is smaller for a while
                if (name !== '') return;
                setRoom((most) => Math.max(most, nativeEvent.layout.height));
                // Not before the list has its room, which a search keeps
                if (!room && initialQuery) setQuery(initialQuery);
              }}
            >
              {nothingFound ? (
                <View accessibilityLiveRegion="polite" style={styles.none}>
                  <Text variant="hint">{t('cookbooks.noMatch', { query: name })}</Text>
                </View>
              ) : (
                <ScrollView style={styles.scroll} contentContainerStyle={styles.rows} keyboardShouldPersistTaps="handled">
                  {shown.map((cookbook) => (
                    <CheckRow
                      key={cookbook.id}
                      size="small"
                      label={cookbook.name}
                      checked={ticked.includes(cookbook.id)}
                      mixed={partly.includes(cookbook.id)}
                      done={false}
                      onChange={(on) => toggle(cookbook.id, on)}
                    />
                  ))}
                </ScrollView>
              )}
            </View>
          ) : null}
        </View>
      </View>
      <Button label={t('cookbooks.done')} onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  // Everything in the sheet is 16px apart as the eye sees it, from letters, a field's edge or a box, like the boxes
  // themselves: the room a line of text (8px for the heading, 4px for a hint) or a row (`rowMarkRoom`) has of its own
  // counts towards it
  body: { flexShrink: 1, marginBottom: -rowMarkRoom },
  heading: { gap: labelGap },
  search: { marginTop: spacing.s },
  searchUnderHint: { marginTop: spacing.m },
  // The add button and the cookbooks are one list. Only the cookbooks give way when room is short
  cookbooks: { flexShrink: 1, gap: spacing.xs },
  room: { flexShrink: 1 },
  // Wider than the rows by the room their hover takes, or the scroll view would cut it off
  scroll: { flexGrow: 0, flexShrink: 1, marginHorizontal: -spacing.l },
  // As far apart as a recipe's ingredients
  rows: { gap: spacing.xs, paddingHorizontal: spacing.l },
  // Under the add button's label
  none: { paddingStart: checkTextInset },
});
