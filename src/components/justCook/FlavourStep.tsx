import { StyleSheet, View } from 'react-native';

import { ChoiceChips, ListGroup, ListRow, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import type { FoodPreferences } from '@/lib/diet/diet';
import { capitalized, flavour, flavoursFor, jarsOf, type Thing } from '@/lib/justCook/dish';
import type { FlavourKey } from '@/lib/justCook/flavours';
import { pagePadding, spacing } from '@/theme';

import { Halves } from './Halves';

type Props = {
  things: Thing[];
  chosen: FlavourKey;
  preferences: FoodPreferences;
  /** Jars the person doesn't have. */
  missing: string[];
  wide: boolean;
  onChoose: (key: FlavourKey) => void;
  onToggleJar: (id: string) => void;
};

/** Step 3: where the taste goes. One flavour of all there are, then its spices, less what isn't in the cupboard. */
export function FlavourStep({ things, chosen, preferences, missing, wide, onChoose, onToggleJar }: Props) {
  const { t, language } = useLanguage();
  const all = flavoursFor(things, preferences);
  const jars = jarsOf(flavour(chosen), preferences);

  const row = (key: FlavourKey) => {
    const there = jarsOf(flavour(key), preferences).filter((jar) => !missing.includes(jar.id));
    return (
      <ListRow
        key={key}
        title={t(`justCook.flavours.${key}`)}
        description={there.length ? capitalized(there.map((jar) => jar[language]).join(', ')) : t('justCook.flavour.nothing')}
        accessory="radio"
        selected={key === chosen}
        onPress={() => onChoose(key)}
      />
    );
  };
  const half = Math.ceil(all.length / 2);

  return (
    <View>
      <View style={wide ? styles.wideBlock : styles.block}>
        <Text variant="groupTitle">{t('justCook.flavour.choose')}</Text>
        {/* One choice, also where it is on two cards */}
        <View accessibilityRole="radiogroup" accessibilityLabel={t('justCook.flavour.choose')}>
          {wide ? (
            <Halves wide stretch left={<ListGroup fill>{all.slice(0, half).map(row)}</ListGroup>} right={<ListGroup fill>{all.slice(half).map(row)}</ListGroup>} />
          ) : (
            <ListGroup>{all.map(row)}</ListGroup>
          )}
        </View>
      </View>
      <View style={wide ? styles.wideBlock : styles.jars}>
        <Text variant="groupTitle">{t('justCook.flavour.jars')}</Text>
        <ChoiceChips
          quiet
          options={jars.map((jar) => ({ key: jar.id, label: jar[language] }))}
          selectedKeys={jars.filter((jar) => !missing.includes(jar.id)).map((jar) => jar.id)}
          onSelect={onToggleJar}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: spacing.l, gap: spacing.s },
  wideBlock: { marginTop: spacing.xl, gap: spacing.s },
  jars: { marginTop: pagePadding, gap: spacing.s },
});
