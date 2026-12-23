import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ChoiceChips, Presence, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { suggestionsLine, type FoodPreferences } from '@/lib/diet/diet';
import { thingKey, thingName, type Thing } from '@/lib/justCook/dish';
import { spacing } from '@/theme';

import { StepHead } from './StepHead';

type Props = {
  /** Bought lately, to start from. */
  bought: Thing[];
  things: Thing[];
  preferences: FoodPreferences;
  onToggle: (thing: Thing) => void;
};

/** Step 1: what is at home, from what was bought lately and what is typed in the docked line. */
export function HomeStep({ bought, things, preferences, onToggle }: Props) {
  const { t, language } = useLanguage();
  // What isn't among the bought things. One tapped away stays, not chosen, until the step is left: nothing moves
  // under the finger, and it is a tap to have it back
  const [added, setAdded] = useState<Thing[]>([]);
  const there = new Set([...bought, ...added].map(thingKey));
  const more = things.filter((thing) => !there.has(thingKey(thing)));
  if (more.length) setAdded([...added, ...more]);

  const chips = (list: Thing[]) => (
    <ChoiceChips
      quiet
      options={list.map((thing) => ({ key: thingKey(thing), label: thingName(thing, language) }))}
      selectedKeys={things.map(thingKey)}
      onSelect={(key) => onToggle(list.find((thing) => thingKey(thing) === key)!)}
    />
  );
  const about = suggestionsLine(preferences, t);

  return (
    <View>
      <StepHead step="home" text={t(bought.length ? 'justCook.home.text' : 'justCook.home.firstText')} />
      {bought.length ? (
        <View style={styles.group}>
          <Text variant="groupTitle">{t('justCook.home.bought')}</Text>
          {chips(bought)}
        </View>
      ) : null}
      <Presence
        items={
          added.length
            ? [
                {
                  key: 'added',
                  node: (
                    <View style={styles.group}>
                      <Text variant="groupTitle">{t('justCook.home.added')}</Text>
                      {chips(added)}
                    </View>
                  ),
                },
              ]
            : []
        }
      />
      {bought.length && about ? (
        <Text variant="hint" style={styles.about}>
          {about}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: spacing.s, paddingTop: spacing.xl },
  about: { marginTop: spacing.l },
});
