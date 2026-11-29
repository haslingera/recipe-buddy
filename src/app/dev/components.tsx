import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { IngredientEditor } from '@/components/recipe/IngredientEditor';
import { IngredientRow } from '@/components/recipe/IngredientRow';
import { StepField } from '@/components/recipe/StepField';
import { RecipeCard } from '@/components/recipe/RecipeCard';
import { StepRow } from '@/components/recipe/StepRow';
import {
  AddButton,
  Appear,
  Button,
  type ButtonVariant,
  type ControlSize,
  Card,
  Chip,
  ChoiceChips,
  Divider,
  EmptyState,
  Field,
  FormSection,
  Grid,
  GridCell,
  haptics,
  IconButton,
  ListGroup,
  ListRow,
  Masonry,
  Menu,
  PageHeader,
  Presence,
  Photo,
  PhotoField,
  Screen,
  Sheet,
  Stepper,
  Tappable,
  Text,
  TextField,
  Toggle,
} from '@/components/ui';
import { ServingsControl } from '@/components/recipe/ServingsControl';
import { CameraIcon, ChefHatIcon, LinkIcon, PencilLineIcon, PencilSimpleIcon, PlusIcon, SlidersHorizontalIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { languageNames, languages, useLanguage } from '@/i18n';
import { confirmDestructive } from '@/lib/confirm';
import { suggestUnits } from '@/lib/units';
import type { Ingredient } from '@/types/recipe';
import { colors, radius, spacing, textStyles, type TextVariant } from '@/theme';

import sampleDish from '../../../assets/samples/dish.jpg';

const noop = () => {};

/**
 * Every UI component in all its variants, in the active language. Reachable from the settings,
 * so it can be checked in every pull request preview and on the phone.
 * The captions are component names from the code and stay untranslated on purpose.
 */
export default function ComponentsScreen() {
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
        <ButtonPlayground />
        <Specimen name="Button hint">
          <Button label={t('form.save')} hint="⌘ Enter" onPress={noop} />
          <Button fit label={t('form.save')} hint="⌘ Enter" onPress={noop} />
        </Specimen>
      </Section>

      <Section title={t('catalog.iconButtons')}>
        <Specimen name='IconButton · tone="muted" · size="small"'>
          <View style={styles.row}>
            <IconButton icon={SlidersHorizontalIcon} label={t('settings.title')} onPress={noop} />
            <IconButton icon={XIcon} label={t('common.close')} onPress={noop} tone="muted" />
            <IconButton icon={SlidersHorizontalIcon} label={t('settings.title')} onPress={noop} size="small" />
            <IconButton icon={XIcon} label={t('common.close')} onPress={noop} tone="muted" size="small" />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.pageHeader')}>
        <Specimen name="PageHeader title">
          <PageHeader title={t('form.newTitle')} />
        </Specimen>
        <Specimen name="PageHeader title action (shortLabel on a narrow window)">
          <PageHeader title={t('list.title')} action={{ label: t('list.add'), shortLabel: t('list.addShort'), onPress: noop }} />
        </Specimen>
        <Specimen name="PageHeader title secondary action (the overview)">
          <PageHeader
            title={t('list.title')}
            secondary={{ icon: SlidersHorizontalIcon, label: t('settings.title'), onPress: noop }}
            action={{ label: t('list.add'), shortLabel: t('list.addShort'), onPress: noop }}
          />
        </Specimen>
        <Specimen name="PageHeader title secondary action only (empty list)">
          <PageHeader title={t('list.title')} secondary={{ icon: SlidersHorizontalIcon, label: t('settings.title'), onPress: noop }} />
        </Specimen>
      </Section>

      <Section title={t('catalog.masonry')}>
        <Specimen name="Masonry columns={3} (each item goes into the shortest column; numbers show the order)">
          <Masonry
            items={[96, 40, 40, 56, 40, 72, 40].map((height, number) => ({ height, number: number + 1 }))}
            columns={3}
            keyOf={(item) => String(item.number)}
            estimateHeight={(item) => item.height}
            renderItem={(item) => (
              <View style={[styles.gridBox, { height: item.height }]}>
                <Text variant="hint">{item.number}</Text>
              </View>
            )}
          />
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
        <Specimen name="Card media={<Photo />}">
          <Card onPress={noop} media={<Photo source={sampleDish} label={t('detail.photoAlt', { title: t('catalog.sampleTitle') })} />}>
            <Text variant="cardTitle">{t('catalog.sampleTitle')}</Text>
            <Text variant="hint">{t('catalog.sampleSource')}</Text>
          </Card>
        </Specimen>
      </Section>

      <Section title={t('catalog.photos')}>
        <Text variant="hint">{t('catalog.photoHint')}</Text>
        <Specimen name="Photo rounded">
          <Photo rounded source={sampleDish} label={t('detail.photoAlt', { title: t('catalog.sampleTitle') })} />
        </Specimen>
        <Specimen name={`Photo source={null} (${t('catalog.photoLoading')})`}>
          <Photo rounded source={null} label="" />
        </Specimen>
        <Specimen name="PhotoField (empty, then with photo)">
          <PhotoFieldCatalog />
        </Specimen>
        <Specimen name="PhotoField dragOver (an image file dragged over it; on the web, drop one on the fields above)">
          <PhotoFieldCatalog dragOver />
        </Specimen>
        <Specimen name="PhotoField fill (as tall as its container)">
          <View style={styles.fillFrame}>
            <PhotoFieldCatalog fill />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.grid')}>
        <Text variant="hint">{t('catalog.gridHint')}</Text>
        <Specimen name="Grid columns={12} middleGap · GridCell column span (the wide recipe form: title block 1/6 + photo 7/6 with stretch · description and source 1/12 · ingredients 1/6 + preparation 7/6 · save 1/6)">
          <Grid columns={12} middleGap={spacing.xxl} rowGap={spacing.s}>
            {[
              [1, 6],
              [7, 6],
              [1, 12],
              [1, 6],
              [7, 6],
              [1, 6],
            ].map(([column, span], index) => (
              <GridCell key={index} column={column} span={span}>
                <View style={styles.gridBox}>
                  <Text variant="hint">{`${column} / ${span}`}</Text>
                </View>
              </GridCell>
            ))}
          </Grid>
        </Specimen>
      </Section>

      <Section title={t('catalog.motion')}>
        <Text variant="hint">{t('catalog.motionHint')}</Text>
        <MotionCatalog />
      </Section>

      <Section title={t('catalog.lists')}>
        <Specimen name='ListGroup · ListRow icon accessory="chevron" · disabled badge'>
          <ListGroup>
            <ListRow icon={PencilLineIcon} title={t('add.writeTitle')} description={t('add.writeDescription')} accessory="chevron" onPress={noop} />
            <ListRow icon={LinkIcon} title={t('add.linkTitle')} description={t('add.linkDescription')} badge={t('add.soon')} disabled />
            <ListRow icon={CameraIcon} title={t('add.photoTitle')} description={t('add.photoDescription')} badge={t('add.soon')} disabled />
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
        <Specimen name="TextField label hint suffix numeric">
          <TextField label={t('form.prepTime')} hint={t('form.optionalHint')} suffix={t('form.minutes')} numeric maxLength={4} />
        </Specimen>
        <Specimen name="TextField multiline maxLines={5} (grows, then scrolls)">
          <TextField accessibilityLabel={t('form.stepLabel', { number: 1 })} placeholder={t('form.stepPlaceholder', { number: 1 })} multiline maxLines={5} />
        </Specimen>
        <Specimen name='Text variant="error"'>
          <Text variant="error">{t('form.titleMissing')}</Text>
        </Specimen>
      </Section>

      <Section title={t('catalog.recipe')}>
        <Specimen name="IngredientRow">
          <IngredientRow amount={t('catalog.sampleAmount')} name={t('catalog.sampleIngredient')} />
        </Specimen>
        <Specimen name="IngredientRow onPress trailing (with a mouse, trailing shows on hover or keyboard focus; on touch always)">
          <IngredientRow
            amount={t('catalog.sampleAmount')}
            name={t('catalog.sampleIngredient')}
            onPress={noop}
            trailing={<IconButton icon={XIcon} tone="muted" label={t('common.close')} onPress={noop} />}
          />
        </Specimen>
        <Specimen name='IngredientRow size="small" (a dense list)'>
          <IngredientRow
            amount={t('catalog.sampleAmount')}
            name={t('catalog.sampleIngredient')}
            onPress={noop}
            size="small"
            trailing={<IconButton icon={XIcon} tone="muted" label={t('common.close')} onPress={noop} size="small" />}
          />
          <IngredientRow
            amount={t('catalog.sampleAmount')}
            name={t('catalog.sampleIngredient')}
            onPress={noop}
            size="small"
            trailing={<IconButton icon={XIcon} tone="muted" label={t('common.close')} onPress={noop} size="small" />}
          />
        </Specimen>
        <Specimen name="StepRow">
          <StepRow label={t('detail.step', { number: 1 })} text={t('catalog.sampleStep')} />
        </Specimen>
      </Section>

      <Section title={t('catalog.forms')}>
        <FormCatalog />
      </Section>

      <Section title={t('catalog.menu')}>
        <Specimen name="Menu">
          <Text variant="hint">{t('catalog.menuHint')}</Text>
          <View style={styles.row}>
            <Menu
              label={t('detail.more')}
              closeLabel={t('common.close')}
              actions={[
                { label: t('detail.edit'), icon: PencilSimpleIcon, onPress: noop },
                { label: t('detail.delete'), icon: TrashIcon, onPress: noop, destructive: true },
              ]}
            />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.emptyState')}>
        <Specimen name="EmptyState icon">
          <Card>
            <EmptyState icon={ChefHatIcon} title={t('list.emptyTitle')} text={t('list.emptyText')} />
          </Card>
        </Specimen>
        <Specimen name="EmptyState icon text action">
          <Card>
            <EmptyState
              icon={ChefHatIcon}
              title={t('list.emptyTitle')}
              text={t('list.emptyText')}
              action={{ label: t('list.add'), icon: PlusIcon, onPress: noop }}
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
            icon={TrashIcon}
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

const buttonVariants: ButtonVariant[] = ['primary', 'secondary', 'text'];
const controlSizes: ControlSize[] = ['default', 'small'];

/** The cover photo field with live state: tap the empty area to add the sample photo, the cross removes it. */
function PhotoFieldCatalog({ fill, dragOver }: { fill?: boolean; dragOver?: boolean }) {
  const { t } = useLanguage();
  const [photo, setPhoto] = useState<string | number | null>(null);

  return (
    <PhotoField
      fill={fill}
      source={photo}
      photoLabel={t('detail.photoAlt', { title: t('catalog.sampleTitle') })}
      addLabel={t('form.photoAdd')}
      changeLabel={t('form.photoChange')}
      removeLabel={t('form.photoRemove')}
      dropLabel={t('form.photoDrop')}
      onPick={() => setPhoto(sampleDish)}
      onRemove={() => setPhoto(null)}
      // Shown as it is, uncropped: the field crops it to fit anyway
      onDropFile={(file) => setPhoto(URL.createObjectURL(file))}
      dragOver={dragOver}
    />
  );
}

/** Animation and haptic feedback, to try. */
function MotionCatalog() {
  const { t } = useLanguage();
  const [round, setRound] = useState(0);
  const [numbers, setNumbers] = useState([1]);

  return (
    <>
      <Specimen name="Appear replay (plays again when it changes)">
        <Appear replay={round}>
          <Card>
            <Text>{t('catalog.appearSample')}</Text>
          </Card>
        </Appear>
        <Button variant="secondary" size="small" label={t('catalog.replay')} onPress={() => setRound((value) => value + 1)} />
      </Specimen>
      <Specimen name="Presence (a new item grows out of the add button below, from the bottom left; a removed one goes back the same way)">
        <View>
          <Presence
            items={numbers.map((number) => ({
              key: String(number),
              node: (
                <View style={styles.presenceItem}>
                  <Card>
                    <Text>{t('form.stepLabel', { number })}</Text>
                  </Card>
                </View>
              ),
            }))}
          />
        </View>
        <View style={styles.row}>
          <Button
            variant="secondary"
            size="small"
            label={t('form.addStep')}
            onPress={() => setNumbers((list) => [...list, Math.max(0, ...list) + 1])}
          />
          <Button
            variant="secondary"
            size="small"
            label={t('form.removeStep', { number: numbers[0] ?? 1 })}
            disabled={numbers.length === 0}
            onPress={() => setNumbers((list) => list.slice(1))}
          />
        </View>
      </Specimen>
      <Specimen name="haptics">
        <Text variant="hint">{t('catalog.hapticsHint')}</Text>
        <View style={styles.row}>
          <Button variant="secondary" size="small" label={t('catalog.hapticSelect')} onPress={haptics.select} />
          <Button variant="secondary" size="small" label={t('catalog.hapticSuccess')} onPress={haptics.success} />
          <Button variant="secondary" size="small" label={t('catalog.hapticWarning')} onPress={haptics.warning} />
        </View>
      </Specimen>
    </>
  );
}

/** The building blocks of the recipe form, with live state so they can be tried. */
function FormCatalog() {
  const { t, language } = useLanguage();
  const [servings, setServings] = useState<number | null>(2);
  const [step, setStep] = useState('');
  const [unit, setUnit] = useState('tbsp');
  const [sheet, setSheet] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([
    { id: 'sample-1', amount: 400, unit: 'g', name: t('catalog.sampleIngredient') },
  ]);

  return (
    <>
      <Specimen name="Stepper">
        <Stepper
          value={servings}
          onChange={setServings}
          label={t('form.servings')}
          decreaseLabel={t('form.servingsDecrease')}
          increaseLabel={t('form.servingsIncrease')}
        />
      </Specimen>
      <Specimen name="TextField note (a message under the field)">
        <TextField label={t('form.stepLabel', { number: 1 })} placeholder={t('form.stepPlaceholder', { number: 1 })} note={t('form.stepsEnterDone', { key: t('form.keyEnter') })} />
      </Specimen>
      <Specimen name="TextField multiline trailing (a small control inside, beside the first line)">
        <TextField
          multiline
          label={t('form.stepLabel', { number: 1 })}
          placeholder={t('form.stepPlaceholder', { number: 1 })}
          trailing={<IconButton size="small" tone="muted" icon={XIcon} label={t('form.removeStep', { number: 1 })} onPress={noop} />}
        />
      </Specimen>
      <Specimen name="TextField leading (a short mark inside, beside the first line)">
        <TextField multiline leading="12" accessibilityLabel={t('form.stepLabel', { number: 12 })} placeholder={t('form.stepPlaceholder', { number: 12 })} />
      </Specimen>
      <Specimen name="TextField error (beside the label, so nothing below moves)">
        <TextField label={t('form.title')} error={t('form.titleMissing')} placeholder={t('form.titlePlaceholder')} />
      </Specimen>
      <Specimen name="Field label hint (a control with its label, and a message under it)">
        <Field label={t('form.photo')} hint={t('form.optionalHint')}>
          <Divider tight />
          <Text variant="hint">{t('form.ingredientsEnterDone', { key: t('form.keyEnter') })}</Text>
        </Field>
      </Specimen>
      <Specimen name='Stepper size="small"'>
        <View style={styles.row}>
          <Stepper
            size="small"
            value={servings}
            onChange={setServings}
            label={t('form.servings')}
            decreaseLabel={t('form.servingsDecrease')}
            increaseLabel={t('form.servingsIncrease')}
          />
        </View>
      </Specimen>
      <Specimen name="FormSection accessory · ServingsControl">
        <FormSection title={t('form.ingredients')} accessory={<ServingsControl value={servings} onChange={setServings} />}>
          <Divider />
        </FormSection>
      </Specimen>
      <Specimen name="FormSection · StepField · AddButton">
        <FormSection title={t('form.steps')}>
          <StepField
            value={step}
            onChangeText={setStep}
            onRemove={() => setStep('')}
            placeholder={t('form.stepPlaceholder', { number: 1 })}
            number={1}
            label={t('form.stepLabel', { number: 1 })}
            removeLabel={t('form.removeStep', { number: 1 })}
            onSubmit={noop}
          />
          <AddButton label={t('form.addStep')} onPress={noop} />
        </FormSection>
      </Specimen>
      <Specimen name="ChoiceChips noneLabel selected">
        <ChoiceChips options={suggestUnits(language)} noneLabel={t('form.noUnit')} selected={unit} onSelect={setUnit} />
      </Specimen>
      <Specimen name="Divider">
        <Divider />
      </Specimen>
      <Specimen name="Tappable">
        <Tappable label={t('catalog.sampleIngredient')} onPress={noop}>
          <Text>{t('catalog.sampleIngredient')}</Text>
        </Tappable>
      </Specimen>
      <Specimen name="Sheet">
        <Button variant="secondary" label={t('catalog.openSheet')} onPress={() => setSheet(true)} />
        {sheet ? (
          <Sheet onClose={() => setSheet(false)} closeLabel={t('common.close')}>
            <Text variant="cardTitle">{t('catalog.sampleTitle')}</Text>
            <Text>{t('catalog.sampleStep')}</Text>
            <Button label={t('form.done')} onPress={() => setSheet(false)} />
          </Sheet>
        ) : null}
      </Specimen>
      <Specimen name="IngredientEditor">
        <IngredientEditor ingredients={ingredients} onChange={setIngredients} />
      </Specimen>
    </>
  );
}

/** One Button whose props can be switched, to see every combination. */
function ButtonPlayground() {
  const { t } = useLanguage();
  const [variant, setVariant] = useState<ButtonVariant>('primary');
  const [size, setSize] = useState<ControlSize>('default');
  const [withIcon, setWithIcon] = useState(true);
  const [disabled, setDisabled] = useState(false);

  const name = [`Button variant="${variant}"`, size === 'small' && 'size="small"', withIcon && 'icon', disabled && 'disabled']
    .filter(Boolean)
    .join(' ');

  return (
    <Specimen name={t('catalog.playground')}>
      <Card style={styles.playground}>
        <Text variant="hint" style={styles.caption}>
          {name}
        </Text>
        <Button variant={variant} size={size} icon={withIcon ? PlusIcon : undefined} label={t('list.add')} onPress={noop} disabled={disabled} />
      </Card>
      <ListGroup accessibilityRole="radiogroup">
        {buttonVariants.map((value) => (
          <ListRow key={value} title={value} accessory="radio" selected={variant === value} onPress={() => setVariant(value)} />
        ))}
      </ListGroup>
      <ListGroup accessibilityRole="radiogroup">
        {controlSizes.map((value) => (
          <ListRow key={value} title={value} accessory="radio" selected={size === value} onPress={() => setSize(value)} />
        ))}
      </ListGroup>
      <Card style={styles.toggles}>
        <Toggle label={t('catalog.withIcon')} value={withIcon} onChange={setWithIcon} />
        <Toggle label={t('catalog.disabled')} value={disabled} onChange={setDisabled} />
      </Card>
    </Specimen>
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
  // A box of a fixed size, to show a field that fills its container (the form's wide layout)
  fillFrame: { width: 280, height: 184 },
  presenceItem: { paddingBottom: spacing.s },
  gridBox: {
    height: 32,
    borderRadius: radius.small,
    backgroundColor: colors.accentWash,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swatch: { width: 96, gap: 2 },
  swatchColor: {
    height: 56,
    borderRadius: radius.small,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.xs,
  },
  playground: { gap: spacing.m },
  toggles: { gap: spacing.m },
});
