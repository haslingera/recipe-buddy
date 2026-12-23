import { Stack } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { ChoiceChips, ListGroup, ListRow, PageHeader, Screen, TagField, Text } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { useLanguage } from '@/i18n';
import { sampledPreferences } from '@/lib/atlas/foodPreferences';
import { addDislikes, diets, exclusions, type Exclusion } from '@/lib/diet/diet';
import { setFoodPreferences, useFoodPreferences } from '@/lib/foodPreferences';
import { useKnobs } from '@/lib/knobs';
import { spacing } from '@/theme';

/**
 * What the person eats: a diet, what is always left out, what they don't like. Everything is optional and counts at
 * once. Theirs alone: the recipes show a quiet hint where something may not fit, only to them.
 */
export default function FoodPreferencesScreen() {
  const { t, language } = useLanguage();
  const trail = usePageTrail(t('foodPreferences.title'));
  const own = useFoodPreferences();
  const sampled = sampledPreferences(useKnobs('foodPreferences').diet, language);
  const { diet, without, dislikes } = sampled ?? own;
  // Made-up ones are never kept
  const change = sampled ? () => {} : setFoodPreferences;

  return (
    <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={t('foodPreferences.title')} />}>
      <Stack.Screen options={{ title: t('foodPreferences.title') }} />
      <Text variant="groupTitle">{t('foodPreferences.diet')}</Text>
      <ListGroup accessibilityRole="radiogroup">
        {diets.map((each) => (
          <ListRow
            key={each}
            title={t(`foodPreferences.diets.${each}`)}
            accessory="radio"
            selected={diet === each}
            onPress={() => change({ diet: each })}
          />
        ))}
      </ListGroup>

      <Text variant="groupTitle" style={styles.section}>
        {t('foodPreferences.withoutTitle')}
      </Text>
      <ChoiceChips
        quiet
        options={exclusions.map((each) => ({ key: each, label: t(`foodPreferences.without.${each}`) }))}
        selectedKeys={without}
        onSelect={(key) => {
          const chosen = key as Exclusion;
          // In the page's order, whatever order they were chosen in
          change({ without: exclusions.filter((each) => (each === chosen ? !without.includes(each) : without.includes(each))) });
        }}
      />

      <Text variant="groupTitle" style={styles.section}>
        {t('foodPreferences.dislikes')}
      </Text>
      <View style={styles.field}>
        <TagField
          label={t('foodPreferences.dislikes')}
          showLabel={false}
          tags={dislikes}
          onChange={(next) => change({ dislikes: next })}
          addTags={addDislikes}
          placeholder={t('foodPreferences.dislikesPlaceholder')}
          removeLabel={(name) => t('foodPreferences.remove', { name })}
        />
        <Text variant="hint">{t('foodPreferences.note')}</Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.m },
  field: { gap: spacing.m },
});
