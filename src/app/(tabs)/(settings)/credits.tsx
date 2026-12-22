import { Linking, StyleSheet } from 'react-native';

import { ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { usePageTrail } from '@/components/navigation/pageTrail';
import { useLanguage } from '@/i18n';
import { spacing } from '@/theme';

const gravityLicense = 'https://github.com/gravity-ui/icons/blob/main/LICENSE';
const ofl = 'https://openfontlicense.org';
const usda = 'https://fdc.nal.usda.gov';

/**
 * What the app is made with, a section per kind, each row opening its license. The icons' license (MIT) asks
 * for its copyright and text to be kept with them: never remove the row or its link.
 */
export default function CreditsScreen() {
  const { t } = useLanguage();
  // The way back, on the line at the page's top
  const trail = usePageTrail(t('credits.title'));
  const sections = [
    { title: t('credits.icons'), items: [{ name: t('credits.gravity'), license: t('credits.gravityLicense'), url: gravityLicense }] },
    {
      title: t('credits.fonts'),
      items: [
        { name: t('credits.dmSans'), license: t('credits.fontLicense'), url: ofl },
        { name: t('credits.ibmPlexSans'), license: t('credits.fontLicense'), url: ofl },
      ],
    },
    // The food table the nutrition is worked out from (src/lib/nutrition/foods.ts); public domain, credited all the same
    { title: t('credits.data'), items: [{ name: t('credits.usda'), license: t('credits.usdaLicense'), url: usda }] },
  ];

  return (
    <Screen floating="bar" header={{ steps: trail }} above={<PageHeader introduced title={t('credits.title')} />}>
      {sections.map((section, index) => [
        <Text key={`${section.title}-title`} variant="groupTitle" style={index > 0 ? styles.section : undefined}>
          {section.title}
        </Text>,
        <ListGroup key={section.title}>
          {section.items.map((item) => (
            <ListRow key={item.name} title={item.name} description={item.license} accessory="chevron" onPress={() => Linking.openURL(item.url)} />
          ))}
        </ListGroup>,
      ])}
      <Text variant="hint">{t('credits.hint')}</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: spacing.l },
});
