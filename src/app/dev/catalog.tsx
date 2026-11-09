import { Camera, ChefHat, Link, PenLine, Plus, SlidersHorizontal, Trash2, Pencil, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IngredientRow } from '@/components/recipe/IngredientRow';
import { RecipeCard } from '@/components/recipe/RecipeCard';
import { StepRow } from '@/components/recipe/StepRow';
import {
  Button,
  Card,
  Chip,
  EmptyState,
  Fab,
  IconButton,
  ListGroup,
  ListRow,
  Menu,
  PotIllustration,
  Screen,
  StepNumber,
  Text,
  TextField,
} from '@/components/ui';
import { languageNames, languages, useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { colors, radius, spacing, textStyles, type TextVariant } from '@/theme';

const noop = () => {};

/**
 * Every UI component in all its variants, in the active language. Reachable from the settings,
 * so it can be checked in every pull request preview and on the phone.
 * The captions are component names from the code and stay untranslated on purpose.
 */
export default function CatalogScreen() {
  const { t, language, setPreference } = useLanguage();

  return (
    <Screen contentContainerStyle={styles.content}>
      <Text variant="hint">{t('catalog.intro')}</Text>
      <ListGroup accessibilityRole="radiogroup">
        {languages.map((value) => (
          <ListRow
            key={value}
            title={languageNames[value]}
            accessory="radio"
            selected={language === value}
            onPress={() => setPreference(value)}
          />
        ))}
      </ListGroup>

      <Section title={t('catalog.colors')}>
        <View style={styles.swatches}>
          {Object.entries(colors).map(([name, value]) => (
            <View key={name} style={styles.swatch}>
              <View style={[styles.swatchColor, { backgroundColor: value }]} />
              <Text variant="label">{name}</Text>
              <Text variant="hint">{value}</Text>
            </View>
          ))}
        </View>
      </Section>

      <Section title={t('catalog.typography')}>
        {(Object.keys(textStyles) as TextVariant[]).map((variant) => (
          <Specimen key={variant} name={`Text variant="${variant}"`}>
            <Text variant={variant}>{t('catalog.typeSample')}</Text>
          </Specimen>
        ))}
      </Section>

      <Section title={t('catalog.buttons')}>
        <Specimen name='Button variant="primary"'>
          <Button label={t('form.save')} onPress={noop} />
        </Specimen>
        <Specimen name='Button variant="primary" disabled'>
          <Button label={t('catalog.disabled')} onPress={noop} disabled />
        </Specimen>
        <Specimen name='Button variant="secondary"'>
          <Button variant="secondary" label={t('common.cancel')} onPress={noop} />
        </Specimen>
        <Specimen name='Button variant="text" icon'>
          <Button variant="text" icon={Plus} label={t('form.addIngredient')} onPress={noop} />
        </Specimen>
      </Section>

      <Section title={t('catalog.iconButtons')}>
        <Specimen name='IconButton · tone="muted"'>
          <View style={styles.row}>
            <IconButton icon={SlidersHorizontal} label={t('settings.title')} onPress={noop} />
            <IconButton icon={X} label={t('common.close')} onPress={noop} tone="muted" />
          </View>
        </Specimen>
        <Specimen name="Fab">
          <Fab label={t('list.add')} onPress={noop} style={styles.inlineFab} />
        </Specimen>
      </Section>

      <Section title={t('catalog.chips')}>
        <Specimen name='Chip tone="neutral" · "mustard" · "peach" · "green"'>
          <View style={styles.row}>
            <Chip label={t('time.minutes', { minutes: 35 })} />
            <Chip label={t('time.minutes', { minutes: 35 })} tone="mustard" />
            <Chip label={t('detail.servings', { count: 2 })} tone="peach" />
            <Chip label={t('catalog.sampleTitle')} tone="green" />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.cards')}>
        <Specimen name="RecipeCard">
          <RecipeCard
            recipe={{ title: t('catalog.sampleTitle'), prepTime: 10, cookTime: 25, sourceNote: t('catalog.sampleSource') }}
            onPress={noop}
          />
        </Specimen>
        <Specimen name="Card">
          <Card>
            <Text>{t('catalog.sampleStep')}</Text>
          </Card>
        </Specimen>
      </Section>

      <Section title={t('catalog.lists')}>
        <Specimen name='ListGroup · ListRow icon accessory="chevron" · disabled badge'>
          <ListGroup>
            <ListRow icon={PenLine} title={t('add.writeTitle')} description={t('add.writeDescription')} accessory="chevron" onPress={noop} />
            <ListRow icon={Link} title={t('add.linkTitle')} description={t('add.linkDescription')} badge={t('add.soon')} disabled />
            <ListRow icon={Camera} title={t('add.photoTitle')} description={t('add.photoDescription')} badge={t('add.soon')} disabled />
          </ListGroup>
        </Specimen>
        <Specimen name='ListGroup accessibilityRole="radiogroup" · ListRow accessory="radio"'>
          <ListGroup accessibilityRole="radiogroup">
            <ListRow title={t('settings.system')} description={t('settings.systemHint')} accessory="radio" selected onPress={noop} />
            <ListRow title={languageNames.de} accessory="radio" onPress={noop} />
          </ListGroup>
        </Specimen>
      </Section>

      <Section title={t('catalog.inputs')}>
        <Specimen name="TextField label">
          <TextField label={t('form.title')} placeholder={t('form.titlePlaceholder')} />
        </Specimen>
        <Specimen name="TextField label multiline">
          <TextField label={t('form.description')} placeholder={t('form.optional')} multiline />
        </Specimen>
        <Specimen name="TextField (accessibilityLabel)">
          <TextField accessibilityLabel={t('form.ingredient')} placeholder={t('form.ingredient')} />
        </Specimen>
        <Specimen name='Text variant="error"'>
          <Text variant="error">{t('form.titleMissing')}</Text>
        </Specimen>
      </Section>

      <Section title={t('catalog.recipe')}>
        <Specimen name="IngredientRow">
          <IngredientRow amount={t('catalog.sampleAmount')} name={t('catalog.sampleIngredient')} />
        </Specimen>
        <Specimen name="StepRow · StepNumber">
          <StepRow number={1} text={t('catalog.sampleStep')} />
          <StepNumber number={12} />
        </Specimen>
      </Section>

      <Section title={t('catalog.menu')}>
        <Specimen name="Menu">
          <Text variant="hint">{t('catalog.menuHint')}</Text>
          <View style={styles.row}>
            <Menu
              label={t('detail.more')}
              closeLabel={t('common.close')}
              actions={[
                { label: t('detail.edit'), icon: Pencil, onPress: noop },
                { label: t('detail.delete'), icon: Trash2, onPress: noop, destructive: true },
              ]}
            />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.emptyState')}>
        <Specimen name="EmptyState icon">
          <Card>
            <EmptyState icon={ChefHat} title={t('list.emptyTitle')} text={t('list.emptyText')} />
          </Card>
        </Specimen>
        <Specimen name="EmptyState illustration + action">
          <Card>
            <EmptyState
              illustration={<PotIllustration />}
              title={t('list.emptyTitle')}
              text={t('list.emptyText')}
              action={{ label: t('list.add'), icon: Plus, onPress: noop }}
            />
          </Card>
        </Specimen>
      </Section>

      <Section title={t('catalog.focus')}>
        <Specimen name=":focus-visible (WebStyles)">
          <Text variant="hint">{t('catalog.focusHint')}</Text>
          <Button label={t('form.save')} onPress={noop} />
          <TextField accessibilityLabel={t('form.title')} placeholder={t('form.titlePlaceholder')} />
          <ListGroup>
            <ListRow title={t('settings.catalog')} accessory="chevron" onPress={noop} />
          </ListGroup>
        </Specimen>
      </Section>

      <Section title={t('catalog.dialog')}>
        <Specimen name="confirmDestructive()">
          <Text variant="hint">{t('catalog.dialogHint')}</Text>
          <Button
            variant="secondary"
            icon={Trash2}
            label={t('detail.delete')}
            onPress={() =>
              confirmDestructive({
                title: t('detail.deleteConfirmTitle'),
                message: t('detail.deleteConfirmMessage', { title: t('catalog.sampleTitle') }),
                actionLabel: t('detail.deleteConfirmAction'),
                cancelLabel: t('common.cancel'),
              })
            }
          />
        </Specimen>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="heading">{title}</Text>
      {children}
    </View>
  );
}

function Specimen({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View style={styles.specimen}>
      <Text variant="hint" style={styles.caption}>
        {name}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl },
  section: { gap: spacing.l },
  specimen: { gap: spacing.s },
  caption: { fontSize: 12, lineHeight: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.m },
  swatch: { width: 96, gap: 2 },
  swatchColor: {
    height: 56,
    borderRadius: radius.small,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xs,
  },
  inlineFab: { position: 'relative', right: 0, bottom: 0 },
});
