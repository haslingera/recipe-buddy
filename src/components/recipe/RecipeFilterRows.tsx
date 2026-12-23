import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps } from 'react-native';

import { ChoiceChips, IconButton, StarRating, Text, TextField, TextLink } from '@/components/ui';
import { MagnifierIcon, XIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { formatMinutes } from '@/lib/format';
import { offeredIngredients, type FilterIngredient, type RecipeFilters } from '@/lib/recipeFilters';
import { spacing } from '@/theme';

/** With more tags than `most`, only the `first` most used (and the chosen ones) show until the rest is asked for. */
const tagRoom = { most: 10, first: 8 };

export type RecipeFilterRowsProps = {
  filters: RecipeFilters;
  onChange: (filters: RecipeFilters) => void;
  /** Every tag of the recipes, the most used first. */
  tags: string[];
  /** Every ingredient of the recipes, the most used first (`indexIngredients`). */
  ingredients: FilterIngredient[];
  /** Holding a tag, e.g. to rename it. Left out where its recipes can only be viewed. */
  onHoldTag?: (tag: string) => void;
  /** Told as the ingredient field takes and loses the focus, for a sheet to keep it in view over the keyboard. */
  onFinding?: (finding: boolean) => void;
  /**
   * What is found keeps the most room it has had, so what is over it stays still where the rows stand on their end (the
   * sheet, at the bottom of the window).
   */
  keepsRoom?: boolean;
  /** What the ingredient field starts with (the atlas). */
  initialTyped?: string;
};

const flip = (items: string[], item: string) => (items.includes(item) ? items.filter((other) => other !== item) : [...items, item]);

/**
 * What the recipes can be filtered by: stars, time, tags and ingredients, each under its heading. Every choice counts at
 * once. The ingredients are last, as that row grows and shrinks while one types: nothing above it moves. In a sheet on a
 * phone (`RecipeFiltersSheet`) and in a card under the sentence from 640px.
 */
export function RecipeFilterRows({ filters, onChange, tags, ingredients, onHoldTag, onFinding, keepsRoom, initialTyped = '' }: RecipeFilterRowsProps) {
  const { t, language } = useLanguage();
  const [typed, setTyped] = useState(initialTyped);
  const [foundRoom, setFoundRoom] = useState(0);
  const [allTags, setAllTags] = useState(false);
  const shownTags = allTags || tags.length <= tagRoom.most ? tags : tags.filter((tag, index) => index < tagRoom.first || filters.tags.includes(tag));
  const found = offeredIngredients(ingredients, typed, language);
  // What is chosen stays in view, whatever is typed
  const offered = [...found, ...ingredients.filter((entry) => filters.ingredients.includes(entry.key) && !found.includes(entry))];
  return (
    <View style={styles.rows}>
      <Row label={t('filters.stars')}>
        <View style={styles.stars}>
          <StarRating
            value={filters.stars}
            onChange={(stars) => onChange({ ...filters, stars })}
            label={t('filters.stars')}
            starLabel={(count) => t('detail.ratingStar', { count })}
          />
          {filters.stars !== null && filters.stars < 5 ? <Text variant="hint">{t('filters.orMore')}</Text> : null}
        </View>
      </Row>
      <Row label={t('filters.time')}>
        <ChoiceChips
          quiet
          options={([30, 60] as const).map((minutes) => ({ key: String(minutes), label: formatMinutes(minutes, t) }))}
          selectedKeys={filters.minutes === null ? [] : [String(filters.minutes)]}
          onSelect={(key) => {
            const minutes = key === '30' ? 30 : 60;
            onChange({ ...filters, minutes: filters.minutes === minutes ? null : minutes });
          }}
        />
      </Row>
      {tags.length ? (
        <Row label={t('filters.tagsLabel')}>
          <ChoiceChips
            quiet
            options={shownTags.map((tag) => ({ key: tag, label: tag, onLongPress: onHoldTag ? () => onHoldTag(tag) : undefined, longPressLabel: t('tags.holdAction') }))}
            selectedKeys={filters.tags}
            onSelect={(tag) => onChange({ ...filters, tags: flip(filters.tags, tag) })}
          />
          {shownTags.length < tags.length ? (
            <Text variant="hint">
              <TextLink label={t('filters.moreTags', { count: tags.length - shownTags.length })} onPress={() => setAllTags(true)} />
            </Text>
          ) : null}
        </Row>
      ) : null}
      {ingredients.length ? (
        <Row label={t('filters.ingredients')}>
          <TextField
            accessibilityLabel={t('filters.find')}
            placeholder={t('filters.find')}
            icon={MagnifierIcon}
            value={typed}
            onChangeText={setTyped}
            onFocus={() => onFinding?.(true)}
            onBlur={() => onFinding?.(false)}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="done"
            trailing={typed ? <IconButton size="small" tone="muted" icon={XIcon} label={t('list.clearSearch')} onPress={() => setTyped('')} /> : undefined}
          />
          <View
            style={[styles.found, keepsRoom && { minHeight: foundRoom }]}
            onLayout={keepsRoom ? (event) => setFoundRoom(Math.max(foundRoom, event.nativeEvent.layout.height)) : undefined}
          >
            {typed.trim() && !found.length ? (
              <Text variant="hint" accessibilityLiveRegion="polite">
                {t('filters.noIngredient')}
              </Text>
            ) : null}
            {offered.length ? (
              <ChoiceChips
                quiet
                keepKeyboard
                options={offered.map(({ key, name }) => ({ key, label: name }))}
                selectedKeys={filters.ingredients}
                onSelect={(key) => {
                  onChange({ ...filters, ingredients: flip(filters.ingredients, key) });
                  // Ready for the next one
                  setTyped('');
                }}
              />
            ) : null}
          </View>
        </Row>
      ) : null}
    </View>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={styles.row}>
      <Text variant="label">{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  rows: { gap: spacing.l },
  row: { gap: spacing.s },
  found: { gap: spacing.s },
  // Pulled out by the room around the pressable stars, so they line up with the heading and the chips
  stars: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginStart: -StarRating.room, marginVertical: -StarRating.room },
});

/**
 * The rows where the room can be short (a keyboard up, a low window): they scroll, and while an ingredient is typed they
 * keep showing their end, the field and what it finds.
 */
export function RecipeFilterScroller({ style, contentContainerStyle, ...rows }: Omit<RecipeFilterRowsProps, 'onFinding'> & Pick<ScrollViewProps, 'style' | 'contentContainerStyle'>) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const finding = useRef(false);
  // Follows the keyboard as it takes the room, and what is found as it comes and goes
  const keepEnd = () => {
    if (finding.current) scroller.current?.scrollToEnd({ animated: false });
  };
  return (
    <ScrollView
      ref={scroller}
      style={style}
      contentContainerStyle={contentContainerStyle}
      keyboardShouldPersistTaps="handled"
      bounces={false}
      onLayout={keepEnd}
      onContentSizeChange={keepEnd}
    >
      <RecipeFilterRows
        {...rows}
        onFinding={(on) => {
          finding.current = on;
        }}
      />
    </ScrollView>
  );
}
