import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChoiceChips, ListGroup, ListRow, Text } from '@/components/ui';
import { useReduceMotion } from '@/components/ui/Appear';
import { foldMotion } from '@/components/ui/foldMotion';
import { usePageScroll } from '@/components/ui/scrollContext';
import { useShrinkingTitleSize } from '@/components/ui/ShrinkingTitle';
import { useLanguage } from '@/i18n';
import { listed, suggestionsLine, type FoodPreferences } from '@/lib/diet/diet';
import { capitalized, firstEmpty, suggestionsFor, thingKey, thingName, thingsFor, type Thing } from '@/lib/justCook/dish';
import type { Part } from '@/lib/justCook/ingredients';
import { spacing } from '@/theme';

import { Halves } from './Halves';

type Props = {
  things: Thing[];
  preferences: FoodPreferences;
  /** Side by side what makes it a meal and what makes it interesting. */
  wide: boolean;
  /** Opens with every row closed (the screen atlas). */
  closed?: boolean;
  onToggle: (thing: Thing) => void;
};

const groups = {
  meal: ['vegetable', 'protein', 'carbs'],
  interesting: ['fat', 'acid', 'crunch'],
} satisfies Record<string, Part[]>;
type Group = keyof typeof groups;

/** Step 2: the parts of a good dish. A row says what is in it and opens onto what goes with it. All of it can be left out. */
export function DishStep({ things, preferences, wide, closed = false, onToggle }: Props) {
  const { t, language } = useLanguage();
  // One open row in each card. The first part nothing is there for is open to begin with; from then on only the person
  // opens and closes them. How often a row was opened tells its chips to be put in order anew
  const [open, setOpen] = useState<Partial<Record<Group, Part>>>(() => {
    const empty = closed ? null : firstEmpty(things);
    return empty ? { [(groups.meal as Part[]).includes(empty) ? 'meal' : 'interesting']: empty } : {};
  });
  const [opened, setOpened] = useState<Partial<Record<Part, number>>>(() => Object.fromEntries(Object.values(open).map((part) => [part, 1])));
  const keepInView = useKeepInView();

  const press = (group: Group, part: Part) => {
    const opens = open[group] !== part;
    setOpen({ ...open, [group]: opens ? part : undefined });
    if (opens) setOpened({ ...opened, [part]: (opened[part] ?? 0) + 1 });
    keepInView.settled(part);
  };
  const names = (list: Thing[]) => listed(list.map((thing) => thingName(thing, language)), t);
  const about = suggestionsLine(preferences, t);

  const card = (group: Group) => (
    <View style={styles.group}>
      <Text variant="groupTitle">{t(`justCook.dish.${group}`)}</Text>
      <ListGroup>
        {groups[group].map((part) => {
          const there = thingsFor(part, things);
          return (
            <View key={part} ref={keepInView.row(part)}>
              <ListRow
                title={t(`justCook.dish.parts.${part}`)}
                description={there.length ? capitalized(names(there)) : t(`justCook.dish.why.${part}`)}
                descriptionOneLine={there.length > 0}
                count={there.length}
                expanded={open[group] === part}
                onPress={() => press(group, part)}
              >
                {opened[part] ? <PartChips key={opened[part]} part={part} things={things} preferences={preferences} onToggle={onToggle} /> : null}
              </ListRow>
            </View>
          );
        })}
      </ListGroup>
    </View>
  );

  return (
    <View>
      <View style={wide ? styles.wideBlock : styles.block}>
        <Halves wide={wide} left={card('meal')} right={card('interesting')} />
      </View>
      {about ? (
        <Text variant="hint" style={styles.about}>
          {about}
        </Text>
      ) : null}
    </View>
  );
}

// At first: this many in all, and this many that aren't there yet
const shownFirst = 5;
const suggestedFirst = 3;
const shownMore = 8;

/** What is there for a part and what could be. Worked out as the row opens: while it is open nothing in it moves. */
function PartChips({ part, things, preferences, onToggle }: Pick<Props, 'things' | 'preferences' | 'onToggle'> & { part: Part }) {
  const { t, language } = useLanguage();
  const [{ first, rest }] = useState(() => {
    const could = suggestionsFor(part, things, preferences).map((id): Thing => ({ id }));
    const there = thingsFor(part, things);
    const cut = Math.max(suggestedFirst, shownFirst - there.length);
    return { first: [...there, ...could.slice(0, cut)], rest: could.slice(cut, cut + shownMore) };
  });
  const options = (list: Thing[]) => list.map((thing) => ({ key: thingKey(thing), label: thingName(thing, language) }));
  return (
    <ChoiceChips
      quiet
      options={options(first)}
      more={{ label: t('justCook.dish.more'), options: options(rest) }}
      selectedKeys={things.map(thingKey)}
      onSelect={(key) => onToggle([...first, ...rest].find((thing) => thingKey(thing) === key)!)}
    />
  );
}

/** As a row opens the one open above it closes, which can take its title up past the page's bar: the page then glides back to it. */
function useKeepInView() {
  const page = usePageScroll();
  const reduce = useReduceMotion();
  const { safe, band, fold } = useShrinkingTitleSize();
  const rows = useRef<Partial<Record<Part, ComponentRef<typeof View> | null>>>({});
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return {
    row: (part: Part) => (node: ComponentRef<typeof View> | null) => {
      rows.current[part] = node;
    },
    /** Once its room has settled. */
    settled: (part: Part) => {
      clearTimeout(timer.current);
      timer.current = setTimeout(async () => {
        const frame = await page?.frame();
        if (!page || !frame) return;
        rows.current[part]?.measureInWindow((_x, top) => {
          const under = top - (frame.top + safe + band - fold);
          if (under < 0) page.scrollTo(Math.max(0, page.offset() + under - spacing.xl), !reduce);
        });
      }, foldMotion.time + 20);
    },
  };
}

const styles = StyleSheet.create({
  block: { marginTop: spacing.l },
  wideBlock: { marginTop: spacing.xl },
  group: { gap: spacing.s },
  about: { marginTop: spacing.l },
});
