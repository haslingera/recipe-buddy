import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Appear, Button, ChoiceChips, ListGroup, ListRow, Presence, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { listed, type FoodPreferences } from '@/lib/diet/diet';
import { flavour, flavoursFor, jarsOf, mainThings, thingName, type Thing } from '@/lib/justCook/dish';
import type { FlavourKey } from '@/lib/justCook/flavours';
import { motion, spacing } from '@/theme';

import { StepHead } from './StepHead';

type Props = {
  things: Thing[];
  chosen: FlavourKey;
  preferences: FoodPreferences;
  /** Jars the person doesn't have. */
  missing: string[];
  /** The jars beside the flavours rather than under the chosen one. */
  wide: boolean;
  onChoose: (key: FlavourKey) => void;
  onToggleJar: (id: string) => void;
};

const shownFirst = 3;

/** Step 3: where the taste goes, from jars that keep for months. */
export function FlavourStep({ things, chosen, preferences, missing, wide, onChoose, onToggleJar }: Props) {
  const { t, language } = useLanguage();
  const all = flavoursFor(things, preferences);
  // The three that suit best, one chosen before, and "as it is" at the end
  const [atFirst] = useState(() => all.filter((key, index) => index < shownFirst || key === chosen || key === 'plain'));
  const [more, setMore] = useState(false);

  const jars = (key: FlavourKey) => {
    const list = jarsOf(flavour(key), preferences);
    if (!list.length) return null;
    return (
      <>
        <Text variant="hint">{t('justCook.flavour.jars')}</Text>
        <ChoiceChips
          quiet
          options={list.map((jar) => ({ key: jar.id, label: jar[language] }))}
          selectedKeys={list.filter((jar) => !missing.includes(jar.id)).map((jar) => jar.id)}
          onSelect={onToggleJar}
        />
      </>
    );
  };
  const row = (key: FlavourKey) => (
    <ListRow
      key={key}
      title={t(`justCook.flavours.${key}.name`)}
      description={t(`justCook.flavours.${key}.text`)}
      accessory="radio"
      selected={key === chosen}
      onPress={() => onChoose(key)}
      expanded={!wide && key === chosen && flavour(key).jars.length > 0}
    >
      {jars(key)}
    </ListRow>
  );
  // Only what the first flavour really suits is named
  const suited = mainThings(things.filter((thing) => thing.id && flavour(all[0]).suits.includes(thing.id)));

  return (
    <View style={styles.step}>
      <StepHead step="flavour" text={suited.length ? t('justCook.flavour.text', { names: listed(suited.map((thing) => thingName(thing, language)), t) }) : t('justCook.flavour.textAny')} />
      <View style={wide && styles.wide}>
        <View style={wide && styles.half}>
          <ListGroup accessibilityRole="radiogroup">
            {all.flatMap((key) =>
              atFirst.includes(key) ? [row(key)] : more ? [<Presence key={key} arrive items={[{ key, node: row(key) }]} />] : [],
            )}
          </ListGroup>
          <Presence
            items={
              more || atFirst.length === all.length
                ? []
                : [
                    {
                      key: 'more',
                      node: (
                        <View style={styles.more}>
                          <Button variant="text" size="small" flush label={t('justCook.flavour.more')} onPress={() => setMore(true)} />
                        </View>
                      ),
                    },
                  ]
            }
          />
        </View>
        {wide ? (
          <View style={[styles.half, styles.beside]}>
            {flavour(chosen).jars.length ? (
              <Appear key={chosen} distance={0} duration={motion.fast} style={styles.jars}>
                <Text variant="subheading">{t(`justCook.flavours.${chosen}.name`)}</Text>
                {jars(chosen)}
              </Appear>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: { gap: spacing.l },
  wide: { flexDirection: 'row', gap: spacing.xxl },
  half: { flex: 1, minWidth: 0 },
  beside: { paddingTop: spacing.m },
  jars: { gap: spacing.m },
  more: { paddingTop: spacing.s },
});
