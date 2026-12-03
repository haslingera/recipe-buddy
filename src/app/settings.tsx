import { router } from 'expo-router';
import { StyleSheet } from 'react-native';

import { ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { useRecipeRepository } from '@/db';
import { languageNames, languages, useLanguage, type LanguagePreference } from '@/i18n';
import { samplePhoto } from '@/lib/samplePhoto';
import { sampleRecipe } from '@/lib/sampleRecipe';
import type { UnitSystem } from '@/lib/unitConversion';
import { setUnitSystem, useUnitSystem } from '@/lib/unitPreference';
import { spacing } from '@/theme';

export default function SettingsScreen() {
  const { t, language, preference, setPreference } = useLanguage();
  const repository = useRecipeRepository();
  const unitSystem = useUnitSystem();
  const unitChoices: { value: UnitSystem; label: string; hint: string }[] = [
    { value: 'written', label: t('settings.unitsWritten'), hint: t('settings.unitsWrittenHint') },
    { value: 'metric', label: t('settings.unitsMetric'), hint: t('settings.unitsMetricHint') },
    { value: 'us', label: t('settings.unitsUs'), hint: t('settings.unitsUsHint') },
  ];

  const choices: { value: LanguagePreference; label: string; hint?: string }[] = [
    { value: 'system', label: t('settings.system'), hint: t('settings.systemHint') },
    ...languages.map((language) => ({ value: language, label: languageNames[language] })),
  ];

  return (
    <Screen>
      <PageHeader title={t('settings.title')} />
      <Text variant="eyebrow">{t('settings.language')}</Text>
      <ListGroup accessibilityRole="radiogroup">
        {choices.map((choice) => (
          <ListRow
            key={choice.value}
            title={choice.label}
            description={choice.hint}
            accessory="radio"
            selected={preference === choice.value}
            onPress={() => setPreference(choice.value)}
          />
        ))}
      </ListGroup>

      <Text variant="eyebrow" style={styles.section}>
        {t('settings.units')}
      </Text>
      <ListGroup accessibilityRole="radiogroup">
        {unitChoices.map((choice) => (
          <ListRow
            key={choice.value}
            title={choice.label}
            description={choice.hint}
            accessory="radio"
            selected={unitSystem === choice.value}
            onPress={() => setUnitSystem(choice.value)}
          />
        ))}
      </ListGroup>
      <Text variant="hint">{t('settings.unitsNote')}</Text>

      <Text variant="eyebrow" style={styles.section}>
        {t('settings.developer')}
      </Text>
      <ListGroup>
        <ListRow
          title={t('settings.catalog')}
          description={t('settings.catalogHint')}
          accessory="chevron"
          onPress={() => router.push('/dev/components')}
        />
        <ListRow
          title={t('settings.sample')}
          description={t('settings.sampleHint')}
          accessory="chevron"
          onPress={async () => {
            const id = await repository.create(sampleRecipe(language));
            router.push(`/recipe/${id}`);
          }}
        />
        <ListRow
          title={t('settings.photoSample')}
          description={t('settings.photoSampleHint')}
          accessory="chevron"
          onPress={async () => {
            const imagePath = await repository.savePhoto(await samplePhoto());
            const id = await repository.create({ ...sampleRecipe(language, 'curry'), imagePath });
            router.push(`/recipe/${id}`);
          }}
        />
      </ListGroup>

      {/* The icons' license (CC BY 4.0) asks for this credit */}
      <Text variant="hint" style={styles.section}>
        {t('settings.iconCredit')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.l },
});
