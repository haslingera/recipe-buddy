import { Linking, StyleSheet } from 'react-native';

import { ListGroup, ListRow, PageHeader, Screen, Text } from '@/components/ui';
import { useLanguage } from '@/i18n';
import { spacing } from '@/theme';

const ccBy = 'https://creativecommons.org/licenses/by/4.0/';
const ofl = 'https://openfontlicense.org';

/**
 * What the app is made with, a section per kind, each row opening its license. The icons' license (CC BY 4.0) asks for
 * the credit, the link and the note that the lines were changed: never remove them.
 */
export default function CreditsScreen() {
  const { t } = useLanguage();
  const sections = [
    { title: t('credits.icons'), items: [{ name: t('credits.solar'), license: t('credits.solarLicense'), url: ccBy }] },
    {
      title: t('credits.fonts'),
      items: [
        { name: t('credits.playfair'), license: t('credits.fontLicense'), url: ofl },
        { name: t('credits.sourceSans'), license: t('credits.fontLicense'), url: ofl },
      ],
    },
  ];

  return (
    <Screen floating="bar">
      <PageHeader title={t('credits.title')} />
      {sections.map((section, index) => [
        <Text key={`${section.title}-title`} variant="eyebrow" style={index > 0 ? styles.section : undefined}>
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
