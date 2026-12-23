import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button, ChoiceChips, ListGroup, ListRow, Presence, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { listed, suggestionsLine, type FoodPreferences } from '@/lib/diet/diet';
import { firstEmpty, known, suggestionsFor, thingKey, thingName, thingsFor, unplaced, type Thing } from '@/lib/justCook/dish';
import type { Part } from '@/lib/justCook/ingredients';
import { spacing } from '@/theme';

import { StepHead } from './StepHead';

type Props = {
  things: Thing[];
  preferences: FoodPreferences;
  /** Side by side what makes it a meal and what makes it taste good. */
  wide: boolean;
  onToggle: (thing: Thing) => void;
};

const groups: { key: 'meal' | 'taste'; parts: Part[] }[] = [
  { key: 'meal', parts: ['vegetable', 'protein', 'carbs'] },
  { key: 'taste', parts: ['fat', 'acid', 'crunch'] },
];

/** Step 2: the parts of a good dish. What is there is ticked; a row opens to what goes with it. All of it can be left out. */
export function DishStep({ things, preferences, wide, onToggle }: Props) {
  const { t, language } = useLanguage();
  // The first part nothing is there for is open to begin with. From then on only the person opens and closes them
  const [open, setOpen] = useState<readonly Part[]>(() => {
    const empty = firstEmpty(things);
    return empty ? [empty] : [];
  });
  const names = (list: Thing[]) => {
    const text = listed(list.map((thing) => thingName(thing, language)), t);
    return text.charAt(0).toLocaleUpperCase() + text.slice(1);
  };
  const others = unplaced(things);
  const about = suggestionsLine(preferences, t);

  return (
    <View style={styles.step}>
      <StepHead step="dish" />
      <View style={[styles.groups, wide && styles.wide]}>
        {groups.map((group) => (
          <View key={group.key} style={[styles.group, wide && styles.half]}>
            <Text variant="groupTitle">{t(`justCook.dish.${group.key}`)}</Text>
            <ListGroup>
              {group.parts.map((part) => {
                const there = thingsFor(part, things);
                const expanded = open.includes(part);
                return (
                  <ListRow
                    key={part}
                    mark={there.length > 0}
                    title={t(`justCook.dish.parts.${part}`)}
                    description={there.length ? names(there) : t(`justCook.dish.why.${part}`)}
                    expanded={expanded}
                    onPress={() => setOpen(expanded ? open.filter((each) => each !== part) : [...open, part])}
                  >
                    <PartChips part={part} things={things} preferences={preferences} onToggle={onToggle} />
                  </ListRow>
                );
              })}
            </ListGroup>
          </View>
        ))}
      </View>
      <View>
        {others.length ? <Text variant="hint">{t('justCook.dish.also', { names: listed(others.map((thing) => thingName(thing, language)), t) })}</Text> : null}
        <Text variant="hint">{[t('justCook.dish.leaveOut'), about].filter(Boolean).join(' ')}</Text>
      </View>
    </View>
  );
}

const shownFirst = 4;
const shownMore = 8;

/** What is there for a part and what could be. Worked out as the row opens: while it is open nothing in it moves. */
function PartChips({ part, things, preferences, onToggle }: Omit<Props, 'wide'> & { part: Part }) {
  const { t, language } = useLanguage();
  const [{ first, rest }] = useState(() => {
    // Only what is there for this part above all: tomatoes are sour too, but are taken out where they are a vegetable
    const there = thingsFor(part, things).filter((thing) => known(thing.id!)?.parts[0] === part);
    const could = suggestionsFor(part, things, preferences).map((id): Thing => ({ id }));
    return { first: [...there, ...could.slice(0, shownFirst)], rest: could.slice(shownFirst, shownFirst + shownMore) };
  });
  const [more, setMore] = useState(false);
  const chips = (list: Thing[], end?: boolean) => (
    <ChoiceChips
      quiet
      options={list.map((thing) => ({ key: thingKey(thing), label: thingName(thing, language) }))}
      selectedKeys={things.map(thingKey)}
      onSelect={(key) => onToggle(list.find((thing) => thingKey(thing) === key)!)}
      trailing={end && rest.length ? <Button variant="text" size="small" label={t('justCook.dish.more')} onPress={() => setMore(true)} /> : undefined}
    />
  );
  return (
    <View>
      {chips(first, !more)}
      <Presence items={more ? [{ key: 'more', node: <View style={styles.more}>{chips(rest)}</View> }] : []} />
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: spacing.l },
  groups: { gap: spacing.xl },
  wide: { flexDirection: 'row', gap: spacing.xxl },
  half: { flex: 1, minWidth: 0 },
  group: { gap: spacing.s },
  more: { paddingTop: 6 },
});
