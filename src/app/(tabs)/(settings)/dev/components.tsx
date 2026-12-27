import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Redirect } from 'expo-router';
import { Platform, StyleSheet, View } from 'react-native';

import { IngredientEditor } from '@/components/recipe/IngredientEditor';
import { IngredientGroupTitle } from '@/components/recipe/IngredientGroupTitle';
import { LinkImportField } from '@/components/recipe/LinkImportField';
import { StepField } from '@/components/recipe/StepField';
import { FilterSentence } from '@/components/recipe/FilterSentence';
import { RecipeFilterRows } from '@/components/recipe/RecipeFilterRows';
import { RecipeRow } from '@/components/recipe/RecipeRow';
import { ScaleAmountsLine } from '@/components/recipe/ScaleAmountsLine';
import { StepIngredientsLine } from '@/components/recipe/StepIngredientsLine';
import { NotesSheet } from '@/components/recipe/NotesSheet';
import { TagSheet } from '@/components/recipe/TagSheet';
import { OpenPageSheet } from '@/components/recipe/OpenPageSheet';
import { QueuedLinkRow } from '@/components/recipe/QueuedLinkRow';
import { StepIngredientsSheet } from '@/components/recipe/StepIngredientsSheet';
import { StepRow } from '@/components/recipe/StepRow';
import {
  CheckMark,
  SheetCorners,
  SheetEnd,
  ShrinkingTitle,
  useShrinkingTitleSize,
  SelectionControls,
  AddButton,
  AnswerDock,
  Appear,
  Avatar,
  AvatarStack,
  BarTitle,
  BackLine,
  BarTitleButton,
  Button,
  type ButtonVariant,
  type ControlSize,
  Card,
  CheckRow,
  Composer,
  DockedLine,
  DockedSearch,
  FittingRoom,
  FoldLabel,
  FoldLine,
  Keycap,
  ListLine,
  SuggestionCard,
  SwipeAway,
  ChatLog,
  ChatMessage,
  Chip,
  ChoiceChips,
  Divider,
  EmptyState,
  Field,
  FeatureBand,
  FileDrop,
  FlowChart,
  FloatingAction,
  LineCopy,
  PageSubmit,
  FormSection,
  Grid,
  GridCell,
  haptics,
  IconButton,
  Highlight,
  IconFacts,
  TakeList,
  StepTimer,
  TimeLink,
  TimerChips,
  TimerRing,
  ListGroup,
  ListRow,
  MediaRow,
  MediaRowSkeleton,
  Notice,
  Menu,
  Select,
  OpeningPage,
  PageHeader,
  Panes,
  PasteButton,
  PeopleLine,
  Presence,
  Photo,
  PhotoCollage,
  PhotoField,
  PhotoTiles,
  PhotoViewer,
  ProgressBar,
  QuestionCard,
  type CardSide,
  type QuestionCardRef,
  TagField,
  RowList,
  Screen,
  Sheet,
  SideNav,
  SideNavLayout,
  DeviceFrame,
  filterGroup,
  type SideNavGroup,
  StarRating,
  DragHandle,
  Lifted,
  useReorder,
  Stepper,
  TabBar,
  TooltipBubble,
  Tappable,
  Text,
  TextLink,
  TextField,
  Toast,
  Skeleton,
  Toggle,
  SheetPresence,
  WebWindow,
} from '@/components/ui';
import { ServingsControl } from '@/components/recipe/ServingsControl';
import { Animated } from '@/components/ui/animated';
import { hoverGroup } from '@/components/ui/interaction';
import { ArrowUpIcon, BasketFilledIcon, BasketIcon, BookFilledIcon, BookIcon, CameraIcon, CheckCircleIcon, CheckIcon, ChefHatFaceIcon, ChefHatIcon, ClipboardTextIcon, ClockIcon, FileTextIcon, FilterIcon, ForkKnifeFilledIcon, ForkKnifeIcon, CloudUploadIcon, CopyIcon, DangerCircleIcon, DownloadSimpleIcon, FireIcon, ImageSquareIcon, LinkIcon, MagnifierIcon, MoveToFolderIcon, PencilLineIcon, PencilSimpleIcon, PlusIcon, PotFilledIcon, PotIcon, ShareIcon, SlidersFilledIcon, SlidersHorizontalIcon, TagIcon, TrashIcon, XIcon } from '@/components/ui/icons';
import { allDrawings, CardsDoneDrawing, ChefHatDrawing, EmptyPlateDrawing, SpillDrawing } from '@/components/ui/drawings';
import { DishDrawing } from '@/components/ui/dishDrawings';
import { dishKinds } from '@/lib/dishDrawing';
import { languageNames, useLanguage } from '@/i18n';
import { queuedLinks } from '@/lib/atlas/fixtures';
import { pastesWithSystemButton } from '@/lib/copiedPicture';
import { atlasPage } from '@/lib/atlas/webPages';
import { confirmDestructive } from '@/lib/confirm';
import { showDevTools } from '@/lib/devTools';
import { noFilters, type RecipeFilters } from '@/lib/recipeFilters';
import { addTags, tagSuggestions } from '@/lib/tags';
import { suggestUnits } from '@/lib/units';
import { formatPartQuantity } from '@/lib/ingredient';
import type { Ingredient, StepIngredient } from '@/types/recipe';
import { colors, floating, motion, photoAspectRatio, radius, spacing, textStyles, type TextVariant } from '@/theme';

import sampleDish from '../../../../../assets/samples/dish.jpg';

const noop = () => {};

const iconTones = ['default', 'muted'] as const;

/**
 * Every UI component in all its variants, in the active language. Reachable from the settings,
 * so it can be checked in every pull request preview and on the phone.
 * The captions are component names from the code and stay untranslated on purpose.
 */
export default function ComponentsScreen() {
  // Not part of the production web version (src/lib/devTools.ts)
  if (!showDevTools) return <Redirect href="/" />;
  return <Catalog />;
}

// The index beside the catalog: every Section registers its title and every Specimen its name, so the index lists the
// sections as they are on the page. Choosing one shows that section with all of its variants on one page; the search
// finds a section by its title or by the name of anything in it.
type Registry = (section: string, name: string | null) => () => void;
const RegistryContext = createContext<Registry>(() => () => {});
/** The keys of the sections that are shown. */
const ShownContext = createContext<Set<string>>(new Set());
const SectionContext = createContext('');

const sectionKey = (section: string) => `s:${section}`;

function Catalog() {
  const [partOpen, setPartOpen] = useState(true);
  const [roomChips, setRoomChips] = useState(2);
  const { t, language } = useLanguage();
  const [toast, setToast] = useState(false);
  const [actionToast, setActionToast] = useState(false);
  // The titles change with the language, so a choice made in the other one no longer counts
  const [choice, setChoice] = useState<{ key: string | null; language: string }>({ key: null, language });
  const [query, setQuery] = useState('');

  // What registered, in page order: section → its specimens' names
  const entries = useRef(new Map<string, { names: string[] }>());
  const [groups, setGroups] = useState<SideNavGroup[]>([]);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schedule = useCallback(() => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => {
      setGroups(
        [...entries.current].map(([section, { names }]) => ({
          key: sectionKey(section),
          label: section,
          items: [],
          // Found by the search, not listed
          keywords: [...new Set(names)].join(' '),
        })),
      );
    }, 0);
  }, []);
  useEffect(() => () => void (pending.current && clearTimeout(pending.current)), []);
  const register = useCallback<Registry>(
    (section, name) => {
      const entry = entries.current.get(section) ?? { names: [] };
      entries.current.set(section, entry);
      if (name !== null) entry.names.push(name);
      schedule();
      return () => {
        if (name === null) entries.current.delete(section);
        else {
          const at = entry.names.indexOf(name);
          if (at >= 0) entry.names.splice(at, 1);
        }
        schedule();
      };
    },
    [schedule],
  );

  // The first section until another is chosen; a search shows every section it finds
  const chosen = choice.language === language ? choice.key : null;
  const selected = chosen && groups.some((group) => group.key === chosen) ? chosen : (groups[0]?.key ?? null);
  const shown = useMemo(
    () => new Set(query.trim() ? groups.filter((group) => filterGroup(group, query)).map((group) => group.key) : selected ? [selected] : []),
    [groups, selected, query],
  );

  return (
    <>
    <SideNavLayout
      browseLabel={t('catalog.browse')}
      closeLabel={t('common.close')}
      resizeLabel={t('catalog.resizeIndex')}
      storageKey="catalog.panes"
      nav={{
        groups,
        selected,
        onSelect: (key) => setChoice({ key, language }),
        flat: true,
        query,
        onQuery: setQuery,
        searchLabel: t('catalog.search'),
        clearLabel: t('list.clearSearch'),
        emptyText: t('catalog.noMatch'),
      }}
    >
    <RegistryContext.Provider value={register}>
    <ShownContext.Provider value={shown}>
    <Screen floating="bar" contentContainerStyle={styles.content}>
      <Text variant="hint">{t('catalog.intro')}</Text>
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
        <Specimen name='Text mark="crossed" · mark="strong" (words inside another Text, in its size)'>
          <Text>
            <Text mark="crossed">{t('catalog.sampleIngredient')}</Text> <Text mark="strong">{t('catalog.sampleTitle')}</Text>
          </Text>
        </Specimen>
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
          <Button busy label={t('importLink.reading')} onPress={noop} />
        </Specimen>
        <Specimen name='Button variant="secondary" size="small" fit icon (sharing the ingredients; on a computer it copies them instead)'>
          <Button variant="secondary" size="small" fit icon={ShareIcon} label={t('detail.share')} onPress={noop} />
          <Button variant="secondary" size="small" fit icon={CopyIcon} label={t('detail.copy')} onPress={noop} />
        </Specimen>
        <Specimen name='Button wide (the stacked choices of a sheet: primary, then secondary and text as wide as it)'>
          <Button label={t('form.save')} onPress={noop} />
          <Button variant="secondary" wide label={t('form.discardRecipe')} onPress={noop} />
          <Button variant="text" wide label={t('form.keepEditing')} onPress={noop} />
        </Specimen>
        <Specimen name='Button destructive (deleting or ending something: cherry instead of eucalyptus)'>
          <Button label={t('detail.deleteConfirmAction')} onPress={noop} destructive />
          <Button variant="text" label={t('detail.deleteConfirmAction')} onPress={noop} destructive />
        </Specimen>
        <ConfirmedButton />
      </Section>

      <Section title={t('catalog.toast')}>
        <ToastPlayground
          onShow={() => {
            setToast(true);
            setTimeout(() => setToast(false), motion.toast);
          }}
          onShowAction={() => {
            setActionToast(true);
            setTimeout(() => setActionToast(false), motion.toast);
          }}
        />
      </Section>

      <Section title={t('catalog.navigation')}>
        <TabBarPlayground />
        {Platform.OS === 'web' ? (
          <Specimen name="OpeningPage (web: the empty page until the app runs, written by the server; tab: a tab's page with its sheet and a mark per tab; any other page is only the frame)">
            <View style={styles.opening}>
              <OpeningPage tab />
            </View>
            <View style={styles.opening}>
              <OpeningPage tab={false} />
            </View>
          </Specimen>
        ) : null}
        <Specimen name='FloatingAction placement="inline" (the add button of a page: a Button; from 640px at the top right of the page, on a phone above the tab bar)'>
          <FloatingAction placement="inline" label={t('list.add')} onPress={noop} />
          <FloatingAction placement="inline" label={t('cookbooks.add')} onPress={noop} />
        </Specimen>
        <Specimen name='FloatingAction placement="inline" fullSize (on a phone, above the tab bar: across the row at the sheet&apos;s end, with the corners of an input, Button docked)'>
          <FloatingAction placement="inline" fullSize label={t('list.add')} onPress={noop} />
        </Specimen>
        <Specimen name="Button docked · secondary docked (what is docked at the sheet's end: the corners of an input)">
          <Button docked label={t('justCook.next')} onPress={noop} />
          <Button docked variant="secondary" label={t('common.back')} onPress={noop} />
        </Specimen>
        <Specimen name='PageSubmit placement="inline" compact (the one Save button of a form on a phone: docked at the bottom, floating over the page, which fades out behind it, a problem with saving above it)'>
          <PageSubmit placement="inline" compact label={t('form.save')} onPress={noop} />
          <PageSubmit placement="inline" compact label={t('form.save')} error={t('form.saveFailed')} onPress={noop} />
        </Specimen>
        <Specimen name='PageSubmit placement="inline" compact={false} (from 640px: at the top right of the page, on the title&apos;s line, staying while the page scrolls)'>
          <PageSubmit placement="inline" compact={false} label={t('form.saveChanges')} hint="⌘ Enter" onPress={noop} />
          <PageSubmit placement="inline" compact={false} busy label={t('form.saving')} onPress={noop} />
        </Specimen>
        <Specimen name='LineCopy (from 640px: a small copy of the button on the title&apos;s line at the end of the back-to line, once the title has gone under it; fades in with the page&apos;s name)'>
          <LineCopy label={t('form.save')} hint="⌘ Enter" onPress={noop} />
          <LineCopy label={t('list.add')} icon={PlusIcon} onPress={noop} />
        </Specimen>
      </Section>

      <Section title={t('catalog.composer')}>
        <ComposerPlayground />
      </Section>

      <Section title={t('catalog.listWriting')}>
        <ListWritingPlayground />
      </Section>

      <Section title={t('catalog.iconButtons')}>
        <IconButtonPlayground />
      </Section>

      <Section title={t('catalog.pageHeader')}>
        <BarTitlePlayground />
        <Specimen name="PageHeader title">
          <PageHeader title={t('form.newTitle')} forceShow />
        </Specimen>
        <Specimen name="PageHeader titleMenu (the title opens a choice, like the overview's collections)">
          <PageHeader
            title={t('collections.all')}
            titleMenu={{ label: t('collections.choose'), onPress: noop }}
            forceShow
          />
        </Specimen>
        <Specimen name="PageHeader trailing (the page's ⋯ menu right beside the title; on a phone it is in the navigation bar instead)">
          <PageHeader
            title={t('form.newTitle')}
            trailing={<Menu label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), onPress: noop }]} />}
            forceShow
          />
        </Specimen>
        <ShrinkingTitleSpecimens />
        <Specimen name="BackLine (the top of a page deeper than a tab: the page one up, from 900px the whole way, each step a small text button)">
          <BackLine
            steps={[{ title: t('cookbooks.title'), onPress: noop }, { title: t('catalog.backLineBook'), onPress: noop }]}
            current={t('catalog.backLineRecipe')}
            joined={false}
            trailing={<Menu label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), onPress: noop }]} />}
          />
        </Specimen>
        <Specimen name="BackLine joined (scrolled: the page's name after a ›, in the text's colour; it fades in and rises 6px)">
          <BackLine
            steps={[{ title: t('cookbooks.title'), onPress: noop }, { title: t('catalog.backLineBook'), onPress: noop }]}
            current={t('catalog.backLineRecipe')}
            joined
            trailing={<Menu label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), onPress: noop }]} />}
          />
        </Specimen>
        <Specimen name="BackLine with a long name (at rest cut only at the ⋯; joined, the page's name is cut first, a step keeps at most half the line)">
          <BackLine
            steps={[{ title: t('cookbooks.title'), onPress: noop }, { title: t('catalog.backLineLongBook'), onPress: noop }]}
            current={t('catalog.backLineRecipe')}
            joined={false}
            trailing={<Menu label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), onPress: noop }]} />}
          />
          <BackLine
            steps={[{ title: t('cookbooks.title'), onPress: noop }, { title: t('catalog.backLineLongBook'), onPress: noop }]}
            current={t('catalog.backLineRecipe')}
            joined
            trailing={<Menu label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), onPress: noop }]} />}
          />
        </Specimen>
        <Specimen name="BackLine with one step (a page right under a tab's own page)">
          <BackLine steps={[{ title: t('settings.title'), onPress: noop }]} current={t('credits.title')} joined={false} />
        </Specimen>
        <Specimen name="BarTitleButton (titleMenu's title in the navigation bar on a phone)">
          <View style={styles.row}>
            <BarTitleButton title={t('list.title')} label={t('collections.choose')} onPress={noop} />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.rows')}>
        <Specimen name="RecipeRow: every detail, then each alone (photo, time, source, rating), not checked yet, and none">
          <RowList
            items={[
              { key: 'all', recipe: { title: t('catalog.sampleTitle'), prepTime: 10, cookTime: 25, sourceNote: t('catalog.sampleSource'), rating: 4 }, photo: sampleDish },
              { key: 'long', recipe: { title: t('catalog.longTitle'), prepTime: 75, cookTime: 50, sourceNote: t('catalog.sampleSource'), rating: 5 }, photo: sampleDish },
              { key: 'photo', recipe: { title: t('catalog.sampleTitle'), prepTime: null, cookTime: null, sourceNote: null }, photo: sampleDish },
              { key: 'time', recipe: { title: t('catalog.sampleTitle'), prepTime: 10, cookTime: 25, sourceNote: null } },
              { key: 'source', recipe: { title: t('catalog.sampleTitle'), prepTime: null, cookTime: null, sourceNote: t('catalog.sampleSource') } },
              { key: 'rating', recipe: { title: t('catalog.sampleTitle'), prepTime: null, cookTime: null, sourceNote: null, rating: 3 } },
              { key: 'unchecked', recipe: { title: t('catalog.sampleTitle'), prepTime: 10, cookTime: 25, sourceNote: t('catalog.sampleSource') }, photo: sampleDish, unchecked: true },
              { key: 'none', recipe: { title: t('catalog.sampleTitle'), prepTime: null, cookTime: null, sourceNote: null } },
            ]}
            keyOf={(row) => row.key}
            renderItem={(row) => (
              <RecipeRow
                recipe={row.recipe}
                photo={row.photo}
                unchecked={row.unchecked}
                onPress={noop}
                menu={<Menu size="small" tone="muted" label={t('select.rowActions', { title: row.recipe.title })} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), icon: PencilSimpleIcon, onPress: noop }]} />}
              />
            )}
          />
        </Specimen>
        <Specimen name="RowList · RecipeRow (without a photo, with a long title)">
          <RowList
            items={[
              { title: t('catalog.sampleTitle'), prepTime: 10, cookTime: 25, sourceNote: t('catalog.sampleSource') },
              { title: t('catalog.longTitle'), prepTime: 15, cookTime: null, sourceNote: '' },
              { title: t('catalog.sampleTitle'), prepTime: null, cookTime: null, sourceNote: '' },
            ]}
            keyOf={(recipe) => `${recipe.title}${recipe.prepTime}`}
            renderItem={(recipe) => <RecipeRow recipe={recipe} onPress={noop} />}
          />
        </Specimen>
        <Specimen name="RowList with one row (no hairline)">
          <RowList
            items={[{ title: t('catalog.sampleTitle'), prepTime: 10, cookTime: 25, sourceNote: t('catalog.sampleSource') }]}
            keyOf={(recipe) => recipe.title}
            renderItem={(recipe) => <RecipeRow recipe={recipe} onPress={noop} />}
          />
        </Specimen>
        <Specimen name="MediaRow media={<Photo fill />}">
          <MediaRow
            title={t('catalog.sampleTitle')}
            description={t('catalog.sampleSource')}
            media={<Photo fill source={sampleDish} label={t('detail.photoAlt', { title: t('catalog.sampleTitle') })} />}
            onPress={noop}
          />
        </Specimen>
        <Specimen name="MediaRow mediaBadge={<StarRating value />} (on a photo and on a drawing)">
          <MediaRow
            title={t('catalog.sampleTitle')}
            description={t('catalog.sampleSource')}
            media={<Photo fill source={sampleDish} label={t('detail.photoAlt', { title: t('catalog.sampleTitle') })} />}
            mediaBadge={<StarRating value={4} label={t('detail.ratingShown', { count: 4 })} />}
            onPress={noop}
          />
          <MediaRow
            title={t('catalog.sampleTitle')}
            description={t('catalog.sampleSource')}
            media={<DishDrawing kind="pasta" size={28} line={1.9} tone="reduced" />}
            mediaBadge={<StarRating value={5} label={t('detail.ratingShown', { count: 5 })} />}
            onPress={noop}
          />
        </Specimen>
        <Specimen name='MediaRow descriptionTone="accent" trailing · QueuedLinkRow (a link waiting for a connection, in each state)'>
          <RowList
            items={queuedLinks(language)}
            keyOf={(link) => link.id}
            renderItem={(link) => <QueuedLinkRow link={link} onOpen={noop} onRemove={noop} />}
          />
        </Specimen>
        <SelectionPlayground />
        <Specimen name="MediaRow wrap (a title and note that may take two lines), extra (what it needs), MediaRowSkeleton rows label (rows on their way)">
          <MediaRow wrap title={t('catalog.sampleLongIngredient') + ' ' + t('catalog.sampleTitle')} description={t('justCook.chat.failed')} />
          <MediaRow wrap title={t('catalog.sampleTitle')} description={t('catalog.sampleSource')} extra={t('justCook.ideas.buy', { names: t('catalog.sampleLongIngredient') })} onPress={noop} />
          <MediaRowSkeleton rows={2} label={t('justCook.ideas.asking')} />
        </Specimen>
        <Specimen name="MediaRow dimmed, no onPress">
          <MediaRow title={t('catalog.sampleTitle')} description={t('sentList.stoppedOn', { date: '10 Nov' })} dimmed />
        </Specimen>
        <Specimen name="FeatureBand (under a recipe someone sent, for a newcomer)">
          <FeatureBand
            title={t('tryIt.bandTitle', { name: 'Andreas' })}
            features={[
              { icon: LinkIcon, title: t('tryIt.saveTitle'), text: t('tryIt.saveText') },
              { icon: ChefHatIcon, title: t('tryIt.cookTitle'), text: t('tryIt.cookText') },
              { icon: ShareIcon, title: t('tryIt.listTitle'), text: t('tryIt.listText') },
            ]}
            action={{ label: t('tryIt.bandAction'), onPress: noop }}
            note={t('tryIt.bandNote')}
          />
        </Specimen>
        {[0, 1, 2, 3, 4].map((count) => (
          <Specimen key={count} name={`MediaRow media={<PhotoCollage />} · ${count} photos`}>
            <MediaRow
              title={t('cookbooks.title')}
              description={count === 1 ? t('cookbooks.countOne') : t('cookbooks.countMany', { count })}
              media={<PhotoCollage sources={Array(count).fill(sampleDish)} label={t('cookbooks.coverAlt', { name: t('catalog.sampleTitle') })} />}
              onPress={noop}
            />
          </Specimen>
        ))}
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
        <Specimen name='Chip tone="quiet" (the tags on a recipe)'>
          <View style={styles.row}>
            {sampleTags.map((tag) => (
              <Chip key={tag} label={tag} tone="quiet" />
            ))}
          </View>
        </Specimen>
        <Specimen name='Chip tone="quiet" onLongPress (a tag held: the pressed shade, a haptic tap, then its sheet)'>
          <HeldTagsCatalog tags={sampleTags} />
        </Specimen>
        <Specimen name="ChoiceChips selectedKeys (several to choose, e.g. tag filters)">
          <TagFiltersCatalog />
        </Specimen>
        <Specimen name="ChoiceChips selectedKeys quiet (several sets on one white surface, as in the recipe filters)">
          <TagFiltersCatalog quiet />
        </Specimen>
        <Specimen name="FilterSentence (what the overview is filtered by)">
          <RecipeFiltersCatalog chosen={{ stars: 4, minutes: 60, tags: sampleTags.slice(0, 3), ingredients: [] }} />
        </Specimen>
        <Specimen name="RecipeFilterRows (in the RecipeFiltersSheet)">
          <RecipeFiltersCatalog rows />
        </Specimen>
        <Specimen name="ChoiceChips selectedKeys scroll (one row that scrolls sideways, on a phone)">
          <TagFiltersCatalog scroll />
        </Specimen>
      </Section>

      <Section title={t('catalog.facts')}>
        <Specimen name="IconFacts">
          <IconFacts
            icon={ClockIcon}
            facts={[
              { value: t('time.minutes', { minutes: 10 }), label: t('detail.prepLabel') },
              { value: t('time.minutes', { minutes: 25 }), label: t('detail.cookLabel') },
            ]}
          />
        </Specimen>
        <Specimen name="IconFacts, no icon">
          <IconFacts
            facts={[
              { value: t('time.minutes', { minutes: 15 }), label: t('detail.prepLabel') },
              { value: t('time.minutes', { minutes: 30 }), label: t('detail.cookLabel') },
            ]}
          />
        </Specimen>
        <Specimen name="TakeList">
          <TakeList
            label={t('cook.take')}
            items={[
              { amount: '1', name: 'piece ginger' },
              { amount: '4', name: 'garlic cloves' },
              { amount: '1½ tsp', name: 'ground coriander' },
              { amount: '', name: 'salt' },
            ]}
          />
        </Specimen>
        <Specimen name="TimeLink (idle, running, up)">
          <Text variant="cookStep">
            {t('catalog.timeLinkSample')} <TimeLink label="8–10 minutes" state="idle" accessibilityLabel={t('cook.timeLink', { time: '8–10 minutes' })} onPress={noop} />,{' '}
            <TimeLink label="25 minutes" state="running" accessibilityLabel={t('cook.timeLink', { time: '25 minutes' })} onPress={noop} />,{' '}
            <TimeLink label="1 hour" state="done" accessibilityLabel={t('cook.timeLink', { time: '1 hour' })} onPress={noop} />
          </Text>
        </Specimen>
        <Specimen name="TimerRing">
          <View style={styles.row}>
            <TimerRing progress={0} />
            <TimerRing progress={0.35} />
            <TimerRing progress={0.8} />
            <TimerRing progress={1} />
          </View>
        </Specimen>
        <Specimen name="StepTimer (running)">
          <StepTimer title="7:42" caption={t('cook.of', { time: '8–10 minutes' })} progress={0.23} done={false} paused={false} labels={{ pause: t('cook.pause'), resume: t('cook.resume'), stop: t('cook.stop'), addMinute: t('cook.addMinute'), done: t('cook.done') }} onPause={noop} onResume={noop} onAddMinute={noop} onStop={noop} />
        </Specimen>
        <Specimen name="StepTimer paused">
          <StepTimer title="7:42" caption={t('cook.paused', { time: '8–10 minutes' })} progress={0.23} done={false} paused labels={{ pause: t('cook.pause'), resume: t('cook.resume'), stop: t('cook.stop'), addMinute: t('cook.addMinute'), done: t('cook.done') }} onPause={noop} onResume={noop} onAddMinute={noop} onStop={noop} />
        </Specimen>
        <Specimen name="StepTimer done (pulses), with the rest of a range">
          <StepTimer
            title={t('cook.checkNow')}
            caption={t('cook.upToMore', { minutes: 2 })}
            progress={1}
            done
            paused={false}
            labels={{ ...{ pause: t('cook.pause'), resume: t('cook.resume'), stop: t('cook.stop'), addMinute: t('cook.addMinute'), done: t('cook.done') }, rest: t('cook.addRest', { minutes: 2 }) }}
            onPause={noop}
            onResume={noop}
            onAddMinute={noop}
            onRest={noop}
            onStop={noop}
          />
        </Specimen>
        <Specimen name="TimerChips (one row, scrolls sideways)">
          <TimerChips
            chips={[
              { key: 'a', label: t('cook.chip', { number: 2, left: t('cook.checkNow') }), accessibilityLabel: 'a', progress: 1, done: true, onPress: noop },
              { key: 'b', label: t('cook.chip', { number: 4, left: '7:42' }), accessibilityLabel: 'b', progress: 0.3, done: false, onPress: noop },
              { key: 'c', label: t('cook.chip', { number: 7, left: '24:10' }), accessibilityLabel: 'c', progress: 0.05, done: false, onPress: noop },
            ]}
          />
        </Specimen>
        <Specimen name="Button inverse, IconButton inverse (on the accent)">
          <View style={[styles.row, styles.onAccent]}>
            <Button variant="secondary" size="small" inverse label={t('cook.addMinute')} onPress={noop} />
            <Button variant="secondary" size="small" inverse label={t('cook.done')} onPress={noop} />
            <IconButton size="small" inverse icon={XIcon} label={t('cook.stop')} onPress={noop} />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.cards')}>
        <Specimen name="Notice">
          <Notice icon={LinkIcon} title={t('importLink.importedFrom', { site: 'example.com' })} text={t('importLink.importedHint')} />
        </Specimen>
        <Specimen name="Notice (FileTextIcon: read from a pasted text)">
          <Notice icon={FileTextIcon} title={t('importText.imported')} text={t('importText.importedHint')} />
        </Specimen>
        <Specimen name="Notice avatar action">
          <Notice
            avatar="Andreas"
            title={t('send.from', { name: 'Andreas' })}
            text={t('send.saveHint')}
            action={<Button size="small" icon={DownloadSimpleIcon} label={t('send.save')} onPress={noop} />}
          />
        </Specimen>
        <Specimen name="Notice outcome (how a save in the browser extension's popup turned out)">
          <Notice outcome="done" title={t('extension.localTitle')} text={<>{t('extension.localText')} <TextLink label={t('extension.localAction')} onPress={noop} /></>} />
          <Notice outcome="failed" title={t('extension.failedTitle')} text={t('extension.failedText')} />
        </Specimen>
        <Specimen name='Notice children (what RecipeBuddy filled in, with the switch to take it out)'>
          <FillNoticeCatalog />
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
        <Specimen name="Photo onPress (opens it large in PhotoViewer: pinch, double-tap or click to zoom, pull down or Esc to close)">
          <PhotoViewerCatalog />
        </Specimen>
        <Specimen name={`Photo source={null} (${t('catalog.photoLoading')})`}>
          <Photo rounded source={null} label="" />
        </Specimen>
        <Specimen name="PhotoField (empty, then with photo)">
          <PhotoFieldCatalog />
        </Specimen>
        <Specimen name="PhotoField pasteHint shortcut (with a real keyboard: what else it takes, under the circle; it steps aside while a file is over it)">
          <PhotoFieldCatalog pasteHint={t('form.photoPaste')} shortcut="⌘V" />
        </Specimen>
        <Specimen name="PhotoField dragOver (an image file dragged over it; on the web, drop one on the fields above)">
          <PhotoFieldCatalog dragOver />
        </Specimen>
        <Specimen name="PhotoField fill (as tall as its container)">
          <View style={styles.fillFrame}>
            <PhotoFieldCatalog fill />
          </View>
        </Specimen>
        <Specimen name="PhotoTiles (the add tile adds the sample photo, up to 4; the cross removes one; on the web, drop photos on them)">
          <PhotoTilesCatalog count={2} />
        </Specimen>
        <Specimen name="PhotoTiles onView (a tap on a photo opens the pages in PhotoViewer: swipe, the arrows or ← → between them)">
          <PhotoTilesCatalog count={3} view />
        </Specimen>
        <Specimen name="PhotoTiles with a document (a PDF: its name in two lines at most, its kind; it doesn't open larger)">
          <PhotoTilesCatalog count={1} documents={[t('catalog.sampleDocument'), t('catalog.sampleDocumentLong')]} />
        </Specimen>
        <Specimen name="PhotoTiles empty">
          <PhotoTilesCatalog count={0} />
        </Specimen>
        <Specimen name="PhotoTiles dragOver (image files dragged over them)">
          <PhotoTilesCatalog count={1} dragOver />
        </Specimen>
        <Specimen name="PhotoTiles without onAdd and onRemove (while the photos are read)">
          <PhotoTilesCatalog count={2} still />
        </Specimen>
      </Section>

      <Section title={t('catalog.fileDrop')}>
        <Text variant="hint">{t('catalog.fileDropHint')}</Text>
        <Specimen name="FileDrop (on the web, drop any file on it)">
          <FileDrop
            dropTitle={t('recipeFiles.dropTitle')}
            title={t('recipeFiles.chooseTitle')}
            hint={t('recipeFiles.dropHint')}
            buttonLabel={t('recipeFiles.choose')}
            onChoose={() => {}}
            onDropFile={() => {}}
          />
        </Specimen>
        <Specimen name="FileDrop dragOver (a file dragged over it)">
          <FileDrop
            dropTitle={t('recipeFiles.dropTitle')}
            title={t('recipeFiles.chooseTitle')}
            hint={t('recipeFiles.dropHint')}
            buttonLabel={t('recipeFiles.choose')}
            onChoose={() => {}}
            dragOver
          />
        </Specimen>
        <Specimen name="FileDrop busy (reading the file)">
          <FileDrop
            dropTitle={t('recipeFiles.dropTitle')}
            title={t('recipeFiles.chooseTitle')}
            hint={t('recipeFiles.dropHint')}
            buttonLabel={t('recipeFiles.choose')}
            onChoose={() => {}}
            busy
          />
        </Specimen>
        <Specimen name="FileDrop error, in a Field">
          <Field label={t('recipeFiles.file')} error={t('recipeFiles.noRecipes')}>
            <FileDrop
              dropTitle={t('recipeFiles.dropTitle')}
              title={t('recipeFiles.chooseTitle')}
              hint={t('recipeFiles.dropHint')}
              buttonLabel={t('recipeFiles.choose')}
              onChoose={() => {}}
              error
            />
            <Text variant="hint">{t('recipeFiles.noRecipesHint')}</Text>
          </Field>
        </Specimen>
      </Section>

      <Section title={t('catalog.progress')}>
        <Specimen name="ProgressBar value={0.3}">
          <ProgressBar value={0.3} label={t('recipeFiles.importingLabel')} />
        </Specimen>
        <Specimen name="ProgressBar value={1}">
          <ProgressBar value={1} label={t('recipeFiles.importingLabel')} />
        </Specimen>
      </Section>

      <Section title={t('catalog.questions')}>
        <QuestionCatalog />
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
        <Specimen name="ListRow shortcut (a keycap before the arrow, only with a real keyboard) · trailing (a control at its end: iOS's Paste button in the photo sheets, which on iOS 16 and later alone takes the press and draws nothing here, so the row shows as on Android)">
          <ListGroup>
            <ListRow icon={CameraIcon} title={t('add.photoTitle')} description={t('add.photoDescription')} accessory="chevron" shortcut="⌘V" onPress={noop} />
            <ListRow
              icon={ClipboardTextIcon}
              title={t('form.photoPasteRow')}
              description={t('form.photoPasteRowDescription')}
              onPress={pastesWithSystemButton ? undefined : noop}
              trailing={<PasteButton kind="image" onPaste={noop} />}
            />
          </ListGroup>
        </Specimen>
        <Specimen name='ListGroup accessibilityRole="radiogroup" · ListRow accessory="radio"'>
          <ListGroup accessibilityRole="radiogroup">
            <ListRow title={t('settings.system')} description={t('settings.systemHint')} accessory="radio" selected onPress={noop} />
            <ListRow title={languageNames.de} accessory="radio" onPress={noop} />
          </ListGroup>
        </Specimen>
        <Specimen name='ListRow accessory="switch" (something that is on or off; the whole row turns it)'>
          <ListGroup>
            <ListRow title={t('tabs.justCook')} description={t('settings.justCookHint')} accessory="switch" selected onPress={noop} />
            <ListRow title={t('tabs.justCook')} accessory="switch" onPress={noop} />
          </ListGroup>
        </Specimen>
        <Specimen name="ListRow readOnly · value (a row that only says something: what the title names in bold, or muted while it is missing)">
          <ListGroup>
            <ListRow readOnly title={t('justCook.chat.part', { part: t('justCook.chat.parts.protein') })} value={{ text: t('catalog.sampleLongIngredient') }} description={t('justCook.chat.why.protein')} />
            <ListRow readOnly title={t('justCook.chat.part', { part: t('justCook.chat.parts.carbs') })} value={{ text: t('justCook.chat.missing'), missing: true }} description={t('justCook.chat.why.carbs')} />
          </ListGroup>
        </Specimen>
        <Specimen name='ChatLog · ChatMessage from="app" · "me" · waiting (a conversation: the app beside its hat, the person in a white bubble; while an answer is on its way the hat breathes)'>
          <ChatLog>
            <ChatMessage from="app" text={t('justCook.chat.hello')} />
            <ChatMessage from="me" text={t('catalog.sampleLongIngredient')} />
            <ChatMessage from="app" text={t('justCook.chat.moment')} />
            <ChatMessage from="app" waiting waitingLabel={t('justCook.chat.thinking')} />
          </ChatLog>
        </Specimen>
        <Specimen name="ListRow expanded · count (a row that opens onto what it holds, and how many of it are chosen)">
          <ListGroup>
            <ListRow title={t('justCook.chat.parts.vegetable')} description={`${t('catalog.sampleLongIngredient')}, ${t('catalog.sampleLongIngredient')}`} descriptionOneLine count={3} expanded={false} onPress={noop} />
            <ListRow title={t('justCook.chat.parts.protein')} description={t('justCook.chat.why.protein')} expanded={partOpen} onPress={() => setPartOpen((current) => !current)}>
              <ChoiceChips
                quiet
                options={['a', 'b', 'c'].map((key, index) => ({ key, label: t(`foodPreferences.without.${(['eggs', 'soy', 'fish'] as const)[index]}`) }))}
                selectedKeys={['a']}
                onSelect={noop}
                more={{ label: t('detail.more'), options: ['d', 'e'].map((key, index) => ({ key, label: t(`foodPreferences.without.${(['nuts', 'gluten'] as const)[index]}`) })) }}
              />
            </ListRow>
          </ListGroup>
        </Specimen>
        <Specimen name='ListRow iconColor="green" · descriptionAlert · destructive (the account in Settings)'>
          <ListGroup>
            <ListRow icon={CloudUploadIcon} title={t('account.syncTitle')} description={t('account.syncHint')} accessory="chevron" onPress={noop} />
            <ListRow icon={CheckCircleIcon} iconColor="green" title="anna@example.com" description={t('account.synced', { when: t('account.justNow') })} />
            <ListRow icon={DangerCircleIcon} title="anna@example.com" description={t('account.notSince', { when: t('account.yesterday', { time: '18:40' }) })} descriptionAlert />
            <ListRow title={t('account.deleteAccount')} destructive onPress={noop} />
          </ListGroup>
        </Specimen>
        <Specimen name='ListRow avatar badge (the people in a shared collection)'>
          <ListGroup>
            <ListRow avatar="Andreas" title={t('sharing.you', { name: 'Andreas' })} badge={t('sharing.owner')} />
            <ListRow avatar="Lena" title="Lena" badge={t('sharing.editor')} accessory="chevron" onPress={noop} />
            <ListRow avatar="Max" title="Max" badge={t('sharing.viewer')} accessory="chevron" onPress={noop} />
            <ListRow icon={LinkIcon} title={t('sharing.inviteLinkTitle', { role: t('sharing.viewer') })} description={t('sharing.inviteLinkHint')} onPress={noop} />
          </ListGroup>
        </Specimen>
        <Specimen name='Avatar · Avatar size="small" · AvatarStack (a shared collection, at most 3)'>
          <View style={styles.row}>
            <Avatar name="Andreas" />
            <Avatar name="Lena" />
            <Avatar name="Max" />
            <Avatar name="Tom" />
            <Avatar name="Lena" size="small" />
            <AvatarStack names={['Andreas', 'Lena', 'Max', 'Tom']} />
          </View>
        </Specimen>
        <Specimen name="PeopleLine (under the overview's title, for a shared collection)">
          <PeopleLine names={['Andreas', 'Lena']} text={`${t('sharing.with', { names: 'Lena' })} · ${t('collections.countMany', { count: 24 })}`} />
        </Specimen>
        <Specimen name="Divider label (between two ways of doing the same thing)">
          <Divider label={t('add.or')} />
        </Specimen>
        <Specimen name="Divider label align=&quot;start&quot; (a section's name at the line's start: the grocery list's recently ticked off)">
          <Divider label={t('groceries.tickedSection')} align="start" />
        </Specimen>
        <Specimen name="Divider label align=&quot;start&quot; fold (a FoldLabel as the section's name, the hairline after it: the grocery list's recently ticked off)">
          <FoldDivider />
        </Specimen>
        <Specimen name="FoldLabel (a quiet section name that folds what is under it: a muted caret in the column of the boxes, turning down as it opens, then the name; caret and name are one button, but only the caret's round mark shows hover, pressed and focus)">
          <FoldDivider plain />
        </Specimen>
      </Section>

      <Section title={t('catalog.inputs')}>
        <Specimen name="TextField label">
          <TextField label={t('form.title')} placeholder={t('form.titlePlaceholder')} />
        </Specimen>
        <Specimen name="TextField label multiline">
          <TextField label={t('form.description')} placeholder={t('form.optional')} multiline />
        </Specimen>
        <Specimen name="TextField icon trailing (search, with a button to clear it once something is typed)">
          <SearchFieldCatalog />
        </Specimen>
        <Specimen name="TagField (tags as chips; Enter or a comma adds one, Backspace takes the last one back; suggestions under it)">
          <TagFieldCatalog />
        </Specimen>
        <Specimen name="TagField showLabel={false} (where a title over it says it already)">
          <TagFieldNoLabelCatalog />
        </Specimen>
        <Specimen name="TagSheet (one tag on every recipe: a new name renames it, another tag's name merges them, with a note under the field; Delete takes it off) · MediaRow with TagIcon (a row of the Tags page)">
          <TagSheetCatalog />
        </Specimen>
        <Specimen name="TextField marked mark · FormSection mark (filled in by RecipeBuddy, to check; plum in focus until it is changed)">
          <>
            <TextField label={t('form.description')} multiline marked mark={t('fill.filledIn')} defaultValue={t('catalog.sampleStep')} />
            <TextField label={t('form.cookTime')} numeric suffix="min" marked mark={t('fill.estimate')} defaultValue="25" />
            <FormSection title={t('form.ingredients')} mark={t('fill.servingsEstimate')}>
              <Divider />
            </FormSection>
          </>
        </Specimen>
        <Specimen name="Skeleton lines label (text that is on its way, e.g. being translated)">
          <>
            <Skeleton lines={1} label={t('translation.translating', { language: t('languageNames.en') })} />
            <Skeleton lines={3} label={t('translation.translating', { language: t('languageNames.en') })} />
          </>
        </Specimen>
        <Specimen name="Skeleton small (for hint text, e.g. nutrition being worked out)">
          <Skeleton small lines={3} label={t('nutrition.working')} />
        </Specimen>
        <Specimen name="Skeleton widths (a list or paragraphs that are being written)">
          <Skeleton widths={[62, 54, 38]} label={t('justCook.recipe.writing')} />
        </Specimen>
        <Specimen name="FittingRoom (its height follows what is in it: chips that take one more line)">
          <View style={{ gap: spacing.s }}>
            <FittingRoom>
              <ChoiceChips quiet options={Array.from({ length: roomChips }, (_, index) => ({ key: String(index), label: t('catalog.sampleLongIngredient') }))} onSelect={noop} />
            </FittingRoom>
            <Button variant="text" size="small" label={t('detail.more')} onPress={() => setRoomChips((count) => (count % 5) + 1)} />
          </View>
        </Specimen>
        <Specimen name="TextField ghost · ghostKey (the rest of a name it could become and the key that takes it) with a text button in it that adds what is typed: Just cook">
          <TextField
            label={t('groceries.emptyLine')}
            value="tom"
            ghost="atoes"
            ghostKey={t('groceries.keyTab')}
            trailing={<Button variant="text" size="small" label={t('groceries.add')} onPress={noop} />}
          />
        </Specimen>
        <Specimen name="TextField (accessibilityLabel)">
          <TextField accessibilityLabel={t('form.ingredient')} placeholder={t('form.ingredient')} />
        </Specimen>
        <Specimen name='TextField autofill="email" (offered saved addresses; every other field opts out)'>
          <TextField label={t('signIn.email')} placeholder={t('signIn.emailPlaceholder')} autofill="email" />
        </Specimen>
        <Specimen name='TextField code autofill="one-time-code" maxLength · error note'>
          <>
            <TextField label={t('signIn.code')} code maxLength={6} autofill="one-time-code" defaultValue="482916" />
            <TextField
              label={t('signIn.code')}
              code
              maxLength={6}
              autofill="one-time-code"
              defaultValue="48291"
              error={t('signIn.codeWrong')}
              note={t('signIn.codeWrongNote')}
            />
          </>
        </Specimen>
        <Specimen name="TextField label hint suffix numeric">
          <TextField label={t('form.prepTime')} hint={t('form.optionalHint')} suffix={t('form.minutes')} numeric maxLength={4} />
        </Specimen>
        <Specimen name="TextField multiline maxLines={5} (grows, then scrolls)">
          <TextField accessibilityLabel={t('form.stepLabel', { number: 1 })} placeholder={t('form.stepPlaceholder', { number: 1 })} multiline maxLines={5} />
        </Specimen>
        <Specimen name="TextField beside (a control on the field's line, lined up with the field)">
          <TextField
            label={t('add.linkLabel')}
            placeholder={t('importLink.placeholder')}
            note={t('add.linkHint')}
            beside={<Button fit label={t('importLink.submit')} onPress={noop} />}
          />
        </Specimen>
        <Specimen name='Text variant="error"'>
          <Text variant="error">{t('form.titleMissing')}</Text>
        </Specimen>
      </Section>

      <Section title={t('catalog.recipe')}>
        <Specimen name="LinkImportField (the Add page's import; the button sits under the field on a phone)">
          <LinkImportField />
        </Specimen>
        <Specimen name='PasteButton (iOS 16 and later only: Apple&apos;s own Paste button, in the link field while a link is copied, and with kind="image" in the photo sheets while a picture is; it draws nothing on Android and the web)'>
          <PasteButton onPaste={() => {}} />
          <PasteButton kind="image" onPaste={() => {}} />
        </Specimen>
        <Specimen name="IngredientGroupTitle (a group's title on the recipe page; first: no room above)">
          <IngredientGroupTitle first title={t('catalog.sampleGroup')} />
          <CheckRow size="small" value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={false} onChange={noop} />
          <IngredientGroupTitle title={t('catalog.sampleGroup')} />
          <CheckRow size="small" value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={false} onChange={noop} />
        </Specimen>
        <Specimen name="TextField strong trailing (a group's title among the ingredients: semibold, add and remove at its end)">
          <TextField
            strong
            accessibilityLabel={t('form.groupTitle')}
            defaultValue={t('catalog.sampleGroup')}
            trailing={
              <>
                <IconButton size="small" icon={PlusIcon} tone="muted" label={t('form.addToGroup', { name: t('catalog.sampleGroup') })} onPress={noop} />
                <IconButton size="small" icon={XIcon} tone="muted" label={t('form.removeGroup', { name: t('catalog.sampleGroup') })} onPress={noop} />
              </>
            }
          />
        </Specimen>
        <Specimen name="CheckRow onOutPress (left out: a greyed box, nothing to tick; MissingSheet and IngredientSheet are in the atlas)">
          <CheckRow size="small" valueWeight="regular" value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} hint={t('swap.left')} checked={false} onChange={noop} onOutPress={noop} />
        </Specimen>
        <Specimen name="StepRow">
          <StepRow label={t('detail.step', { number: 1 })} text={t('catalog.sampleStep')} />
        </Specimen>
      </Section>

      <Section title={t('catalog.cooking')}>
        <CookingCatalog />
      </Section>

      <Section title={t('catalog.forms')}>
        <FormCatalog />
      </Section>

      <Section title={t('catalog.menu')}>
        <Specimen name='Menu size="small" tone="muted" (the ⋯ at the end of a list row)'>
          <View style={styles.row}>
            <Menu
              size="small"
              tone="muted"
              label={t('select.rowActions', { title: t('catalog.sampleTitle') })}
              closeLabel={t('common.close')}
              actions={[
                { label: t('detail.edit'), icon: PencilSimpleIcon, onPress: noop },
                { label: t('select.action'), icon: CheckCircleIcon, onPress: noop },
                { label: t('detail.delete'), icon: TrashIcon, onPress: noop, destructive: true },
              ]}
            />
          </View>
        </Specimen>
        <Specimen name='Menu with groups (MenuAction group; destructive entries are a group of their own)'>
          <Text variant="hint">{t('catalog.menuHint')}</Text>
          <View style={styles.row}>
            <Menu
              label={t('detail.more')}
              closeLabel={t('common.close')}
              actions={[
                { label: t('nutrition.showPerIngredient'), icon: FireIcon, group: 'page', onPress: noop },
                { label: t('detail.edit'), icon: PencilSimpleIcon, onPress: noop },
                { label: t('collections.move'), icon: MoveToFolderIcon, onPress: noop },
                { label: t('collections.copy'), icon: CopyIcon, onPress: noop },
                { label: t('select.removeFromCookbook'), icon: XIcon, group: 'destructive', onPress: noop },
                { label: t('detail.delete'), icon: TrashIcon, onPress: noop, destructive: true },
              ]}
            />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.menu')}>
        <Specimen name="Select (a dropdown for one choice)">
          <View style={styles.row}>
            <SelectSample />
          </View>
        </Specimen>
        <Specimen name="Select small (beside a name, as in the dev panel), as it starts and changed">
          <View style={styles.row}>
            <SelectSample size="small" />
            <SelectSample size="small" start="many" />
          </View>
        </Specimen>
      </Section>

      <Section title={t('catalog.emptyState')}>
        <Specimen name="ChefHatFaceIcon (the app icon's hat: our own drawing, not the set's) beside ChefHatIcon, at 14, 24 and 32">
          <View style={styles.iconRow}>
            {[14, 24, 32].map((size) => (
              <View key={size} style={styles.iconRow}>
                <ChefHatFaceIcon size={size} color={colors.text} />
                <ChefHatIcon size={size} color={colors.text} />
              </View>
            ))}
          </View>
        </Specimen>
        <Specimen name="Icons drawn by us, as the set has none: the tabs' line and filled icons, the clipboard, adding a photo; at 22 and 32">
          {[22, 32].map((size) => (
            <View key={size} style={styles.iconRow}>
              {[ForkKnifeIcon, ForkKnifeFilledIcon, PotIcon, PotFilledIcon, BookIcon, BookFilledIcon, BasketIcon, BasketFilledIcon, SlidersHorizontalIcon, SlidersFilledIcon, FilterIcon, ClipboardTextIcon, ImageSquareIcon].map((IconComponent, index) => (
                <IconComponent key={index} size={size} color={colors.text} />
              ))}
            </View>
          ))}
        </Specimen>
        <Specimen name="Drawings (drawings.tsx)">
          <View style={styles.drawingRow}>
            {Object.entries(allDrawings).map(([name, DrawingComponent]) => (
              <View key={name} style={styles.drawingItem}>
                <DrawingComponent />
                <Text variant="hint">{name.replace(/Drawing$/, '')}</Text>
              </View>
            ))}
          </View>
        </Specimen>
        <Specimen name="DishDrawing (dishDrawings.tsx; a recipe without a photo): full on the recipe page, over a centre cross to check it sits in the middle by eye; tone reduced in a row's tile">
          <View style={styles.drawingRow}>
            {dishKinds.map((kind) => (
              <View key={kind} style={styles.drawingItem}>
                <View style={styles.dishCross}>
                  <View style={styles.dishCrossH} />
                  <View style={styles.dishCrossV} />
                  <DishDrawing kind={kind} size={dishCrossSize} />
                </View>
                <Text variant="hint">{kind}</Text>
              </View>
            ))}
          </View>
        </Specimen>
        <Specimen name="MediaRow · DishDrawing tone reduced (a recipe row without a photo)">
          <View style={styles.dishRows}>
            {dishKinds.map((kind) => (
              <View key={kind} style={styles.dishRow}>
                <MediaRow title={kind} media={<DishDrawing kind={kind} size={28} line={1.9} tone="reduced" />} onPress={noop} />
              </View>
            ))}
          </View>
        </Specimen>
        <Specimen name="EmptyState drawing">
          <EmptyState drawing={ChefHatDrawing} title={t('list.emptyTitle')} text={t('list.emptyText')} />
        </Specimen>
        <Specimen name="EmptyState drawing title only">
          <EmptyState drawing={EmptyPlateDrawing} title={t('detail.missing')} />
        </Specimen>
        <Specimen name="EmptyState drawing text action quiet (a way back rather than on)">
          <EmptyState drawing={CardsDoneDrawing} title={t('tagTidy.doneTitle')} text={t('tagTidy.doneText')} action={{ label: t('tagTidy.undo'), onPress: noop, quiet: true }} />
        </Specimen>
        <Specimen name="EmptyState drawing text action">
          <EmptyState
            drawing={SpillDrawing}
            title={t('send.loadFailedTitle')}
            text={t('common.loadFailedText')}
            action={{ label: t('common.tryAgain'), onPress: noop }}
          />
        </Specimen>
        <Specimen name="EmptyState titleWeight medium">
          <EmptyState drawing={EmptyPlateDrawing} title={t('detail.missing')} titleWeight="medium" />
        </Specimen>
        <Specimen name="EmptyState inline">
          <EmptyState inline icon={CheckCircleIcon} title={t('groceries.allTicked')} />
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

      <Section title={t('catalog.devTools')}>
        <Specimen name="SideNav (the index of the catalog and the screen atlas)">
          <SideNavCatalog />
        </Specimen>
        <Specimen name="SideNav flat (the groups are the entries)">
          <View style={styles.sideNavFrame}>
            <SideNav
              flat
              groups={[
                { key: 'a', label: t('catalog.colors'), items: [] },
                { key: 'b', label: t('catalog.typography'), items: [] },
                { key: 'c', label: t('catalog.buttons'), items: [] },
              ]}
              selected="b"
              onSelect={noop}
              query=""
              onQuery={noop}
              searchLabel={t('catalog.search')}
              clearLabel={t('list.clearSearch')}
              emptyText={t('catalog.noMatch')}
            />
          </View>
        </Specimen>
        <Specimen name="Panes (columns with lines that drag, or move with the arrow keys; the middle takes what is left)">
          <View style={styles.panesFrame}>
            <Panes
              storageKey="catalog.panes.sample"
              left={<Text variant="hint">{t('catalog.buttons')}</Text>}
              right={<Text variant="hint">{t('catalog.rows')}</Text>}
              leftLabel={t('catalog.resizeIndex')}
              rightLabel={t('catalog.resizeIndex')}
            >
              <Text style={styles.paneText}>{t('catalog.sampleTitle')}</Text>
            </Panes>
          </View>
        </Specimen>
        <Specimen name="FlowChart (boxes in stripes, lines with corners and labels, the chosen box outlined; pressing a box chooses it)">
          <FlowChart
            width={560}
            height={200}
            selected="b"
            onSelect={noop}
            bands={[{ top: 10, bottom: 190, label: t('catalog.rows') }]}
            nodes={[
              { key: 'a', title: t('list.title'), sub: '2', x: 220, y: 30, width: 130, height: 46 },
              { key: 'b', title: t('detail.edit'), sub: '3', x: 220, y: 120, width: 130, height: 46 },
              { key: 'c', title: t('send.pageTitle'), x: 400, y: 120, width: 130, height: 46, dashed: true },
            ]}
            edges={[
              { points: [[285, 76], [285, 120]], label: t('list.add'), labelAt: [320, 104] },
              { points: [[350, 143], [400, 143]] },
            ]}
            bandsFrom={200}
          />
        </Specimen>
        <Specimen name="DeviceFrame (a page of the app in the room it is given; web only)">
          <View style={styles.row}>
            <View style={styles.deviceFrame}>
              <DeviceFrame src="/dev/frame?testProfile=atlas-out-some-en&screen=overview&state=list&data=some" title="Overview" />
            </View>
          </View>
        </Specimen>
      </Section>
    </Screen>
    </ShownContext.Provider>
    </RegistryContext.Provider>
    </SideNavLayout>
    <Toast visible={toast} title={t('detail.copiedTitle', { count: 6 })} text={t('detail.copiedHint')} />
    <Toast
      visible={actionToast}
      floating="bar"
      title={t('groceries.removedOne', { name: t('catalog.sampleIngredient') })}
      action={{ label: t('groceries.undo'), onPress: () => setActionToast(false) }}
    />
    </>
  );
}

const buttonVariants: ButtonVariant[] = ['primary', 'secondary', 'text'];
const controlSizes: ControlSize[] = ['default', 'small'];

const sampleTags = ['quick', 'vegetarian', 'brunch', 'baking', 'pasta', 'soup', 'bread'];

/** The overview's sentence and what it opens, working on made-up ingredients. */
function RecipeFiltersCatalog({ rows, chosen = noFilters }: { rows?: boolean; chosen?: RecipeFilters }) {
  const { t } = useLanguage();
  const [filters, setFilters] = useState(chosen);
  const ingredients = [t('catalog.sampleIngredient'), t('catalog.sampleLongIngredient')].map((name) => ({ key: name, name }));
  return rows ? (
    <RecipeFilterRows filters={filters} onChange={setFilters} tags={sampleTags} ingredients={ingredients} />
  ) : (
    <FilterSentence filters={filters} ingredientNames={[]} onClear={noop} />
  );
}

function TagFiltersCatalog({ scroll, quiet }: { scroll?: boolean; quiet?: boolean }) {
  const [chosen, setChosen] = useState<string[]>(['vegetarian']);
  return (
    <ChoiceChips
      scroll={scroll}
      quiet={quiet}
      options={sampleTags.map((tag) => ({ key: tag, label: tag }))}
      selectedKeys={chosen}
      onSelect={(tag) => setChosen((current) => (current.includes(tag) ? current.filter((other) => other !== tag) : [...current, tag]))}
    />
  );
}

function SearchFieldCatalog() {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  return (
    <TextField
      accessibilityLabel={t('list.search')}
      placeholder={t('list.search')}
      icon={MagnifierIcon}
      value={query}
      onChangeText={setQuery}
      trailing={query ? <IconButton size="small" tone="muted" icon={XIcon} label={t('list.clearSearch')} onPress={() => setQuery('')} /> : undefined}
    />
  );
}

function SideNavCatalog() {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<string | null>('button');
  const [query, setQuery] = useState('');
  return (
    <View style={styles.sideNavFrame}>
      <SideNav
        groups={[
          { key: 'buttons', label: t('catalog.buttons'), items: [{ key: 'button', label: 'Button' }, { key: 'icon', label: 'IconButton' }] },
          { key: 'rows', label: t('catalog.rows'), items: [{ key: 'media', label: 'MediaRow' }, { key: 'check', label: 'CheckRow' }] },
        ]}
        selected={selected}
        onSelect={setSelected}
        allLabel={t('atlas.states.all')}
        query={query}
        onQuery={setQuery}
        searchLabel={t('catalog.search')}
        clearLabel={t('list.clearSearch')}
        emptyText={t('catalog.noMatch')}
      />
    </View>
  );
}

function TagFieldCatalog() {
  const { t } = useLanguage();
  const [tags, setTags] = useState<string[]>(['quick', 'vegetarian']);
  return (
    <TagField
      label={t('form.tags')}
      hint={t('form.optionalHint')}
      tags={tags}
      onChange={setTags}
      addTags={addTags}
      suggestionsFor={(typed) => tagSuggestions(sampleTags, tags, typed)}
      placeholder={t('form.tagsPlaceholder')}
      removeLabel={(tag) => t('form.removeTag', { tag })}
      note={t('form.tagsNote')}
    />
  );
}

function TagFieldNoLabelCatalog() {
  const { t } = useLanguage();
  const [tags, setTags] = useState<string[]>([]);
  return <TagField label={t('form.tags')} showLabel={false} tags={tags} onChange={setTags} addTags={addTags} placeholder={t('form.tagsPlaceholder')} removeLabel={(tag) => t('form.removeTag', { tag })} />;
}

/** A recipe's tags that open the tag's sheet when held, as on a recipe page. */
function HeldTagsCatalog({ tags }: { tags: string[] }) {
  const { t } = useLanguage();
  const [held, setHeld] = useState<string | null>(null);
  const close = () => setHeld(null);
  return (
    <>
      <View style={styles.row}>
        {tags.map((tag) => (
          <Chip key={tag} label={tag} tone="quiet" onLongPress={() => setHeld(tag)} longPressLabel={t('tags.holdAction')} />
        ))}
      </View>
      <SheetPresence>
        {held ? (
          <TagSheet tag={held} count={1} tags={tags.map((tag) => ({ tag, count: 1 }))} others={[]} onRename={close} onDelete={close} onClose={close} />
        ) : null}
      </SheetPresence>
    </>
  );
}

/**
 * Rows of the Tags page that open the tag's sheet: one on a recipe of your own (try typing the other tag's name to see
 * the merge), one on two recipes shared with Lena.
 */
function TagSheetCatalog() {
  const { t, language } = useLanguage();
  const [open, setOpen] = useState<'own' | 'shared' | null>(null);
  const veggie = 'veggie';
  const vegetarian = language === 'de' ? 'vegetarisch' : 'vegetarian';
  const counts = [
    { tag: vegetarian, count: 2 },
    { tag: veggie, count: 1 },
  ];
  const close = () => setOpen(null);
  return (
    <>
      <MediaRow title={veggie} description={t('tags.countOne')} media={<TagIcon size={22} color={colors.muted} />} onPress={() => setOpen('own')} />
      <MediaRow title={vegetarian} description={t('tags.countMany', { count: 2 })} media={<TagIcon size={22} color={colors.muted} />} onPress={() => setOpen('shared')} />
      <SheetPresence>
        {open ? (
          <TagSheet
            key={open}
            tag={open === 'own' ? veggie : vegetarian}
            count={open === 'own' ? 1 : 2}
            tags={counts}
            others={open === 'shared' ? ['Lena'] : []}
            onRename={close}
            onDelete={close}
            onClose={close}
          />
        ) : null}
      </SheetPresence>
    </>
  );
}

/** The cover photo field with live state: tap the empty area to add the sample photo, the cross removes it. */
function PhotoFieldCatalog({ fill, dragOver, pasteHint, shortcut }: { fill?: boolean; dragOver?: boolean; pasteHint?: string; shortcut?: string }) {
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
      pasteHint={pasteHint}
      shortcut={shortcut}
    />
  );
}

/** Photos of a recipe's pages with live state: the add tile adds the sample photo, the cross removes one. */
function PhotoTilesCatalog({ count, dragOver, still, view, documents = [] }: { count: number; dragOver?: boolean; still?: boolean; view?: boolean; documents?: string[] }) {
  const { t } = useLanguage();
  const [viewing, setViewing] = useState<number | null>(null);
  const [photos, setPhotos] = useState<{ key: string; source: string | number; document?: { name: string; kind: string } }[]>(() => [
    ...Array.from({ length: count }, (_, index) => ({ key: String(index), source: sampleDish })),
    ...documents.map((name, index) => ({ key: `document${index}`, source: '', document: { name, kind: t('importPhoto.pdfKind') } })),
  ]);

  const field = (
    <PhotoTiles
      photos={photos}
      photoLabel={(n) => t('importPhoto.photoLabel', { n })}
      documentLabel={(n, name) => t('importPhoto.pdfLabel', { n, name })}
      removeLabel={(n) => t('importPhoto.remove', { n })}
      addLabel={t('importPhoto.add')}
      max={4}
      onAdd={still ? undefined : () => setPhotos((current) => [...current, { key: String(Date.now()), source: sampleDish }])}
      onRemove={still ? undefined : (index) => setPhotos((current) => current.filter((_, at) => at !== index))}
      onDropFiles={
        still ? undefined : (files) => setPhotos((current) => [...current, ...files.map((file) => ({ key: `${file.name}${Date.now()}`, source: URL.createObjectURL(file) }))].slice(0, 4))
      }
      dragOver={dragOver}
      viewHint={view ? t('photoViewer.openHint') : undefined}
      onView={view ? setViewing : undefined}
    />
  );
  if (viewing === null || !photos[viewing]) return field;
  return (
    <>
      {field}
      <PhotoViewer
        photos={photos}
        index={viewing}
        caption={(index) => t('photoViewer.page', { n: index + 1, count: photos.length })}
        photoLabel={(index) => t('importPhoto.photoLabel', { n: index + 1 })}
        closeLabel={t('common.close')}
        previousLabel={t('photoViewer.previous')}
        nextLabel={t('photoViewer.next')}
        onClose={() => setViewing(null)}
      />
    </>
  );
}

/** A photo that opens large: the cover of the sample recipe. */
function PhotoViewerCatalog() {
  const { t } = useLanguage();
  const [viewing, setViewing] = useState(false);
  const label = t('detail.photoAlt', { title: t('catalog.sampleTitle') });
  return (
    <>
      <Photo
        rounded
        source={sampleDish}
        label={label}
        pressHint={t('photoViewer.openHint')}
        onPress={() => setViewing(true)}
      />
      {viewing ? (
        <PhotoViewer
          photos={[{ key: 'sample', source: sampleDish, ratio: photoAspectRatio }]}
          index={0}
          caption={() => t('catalog.sampleTitle')}
          photoLabel={() => label}
          closeLabel={t('common.close')}
          previousLabel={t('photoViewer.previous')}
          nextLabel={t('photoViewer.next')}
          onClose={() => setViewing(false)}
        />
      ) : null}
    </>
  );
}

/** The building blocks of cooking mode, with live state. */
// Three ingredients for the step specimens: the oil is shared with another step, which uses half of it
const catalogIngredients: Ingredient[] = [
  { id: 'c-oil', amount: 2, unit: 'tbsp', name: 'Olive oil' },
  { id: 'c-onion', amount: 1, unit: '', name: 'Onion' },
  { id: 'c-tomatoes', amount: 400, unit: 'g', name: 'Chopped tomatoes' },
];

function CookingCatalog() {
  const { t, language } = useLanguage();
  const [checked, setChecked] = useState(false);
  const [on, setOn] = useState(true);
  const [amount, setAmount] = useState<number | null>(1.5);
  const [links, setLinks] = useState<StepIngredient[]>([{ ingredientId: 'c-oil', amount: 1 }, { ingredientId: 'c-onion' }]);
  const [sheet, setSheet] = useState(false);
  const [notesSheet, setNotesSheet] = useState(false);
  const [notes, setNotes] = useState<string | null>(t('catalog.sampleNotes'));
  const [rating, setRating] = useState<number | null>(3);
  const [flash, setFlash] = useState(0);
  const [footerShown, setFooterShown] = useState(true);

  return (
    <>
      <Specimen name="CheckRow value label (unticked and ticked)">
        <View>
          <CheckRow value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={checked} onChange={setChecked} />
          <Divider tight />
          <CheckRow value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={!checked} onChange={(value) => setChecked(!value)} />
        </View>
      </Specimen>
      <Specimen name="CheckRow detail (a quiet figure at the end, fading in and out: an ingredient's calories)">
        <View>
          <CheckRow size="small" value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={checked} onChange={setChecked} detail={checked ? null : t('nutrition.kcal', { kcal: 239 })} />
          <CheckRow size="small" value="2" label={t('catalog.sampleIngredient')} checked={false} onChange={noop} detail={t('nutrition.kcal', { kcal: 1456 })} />
        </View>
      </Specimen>
      <Specimen name="CheckRow aside (quiet words after the label; coming later they fade in and open the room of their line: tick the first)">
        <View style={styles.narrow}>
          <CheckRow size="small" valueWeight="regular" value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={checked} onChange={setChecked} aside={checked ? t('catalog.sampleAside') : null} />
          <CheckRow size="small" valueWeight="regular" value="2" label={t('catalog.sampleIngredient')} checked={false} onChange={noop} aside={t('catalog.sampleAside')} />
        </View>
      </Specimen>
      <Specimen name="CheckRow onLongPress (a grocery: a tap ticks, holding it edits)">
        <CheckRow value="1 l" label={t('catalog.sampleIngredient')} checked={false} onChange={noop} onLongPress={noop} />
      </Specimen>
      <Specimen name="CheckRow size=&quot;small&quot; (36px, for a list that is read as much as it is ticked)">
        <View>
          <CheckRow size="small" value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={checked} onChange={setChecked} />
          <CheckRow size="small" value={t('catalog.sampleAmount')} label={t('catalog.sampleIngredient')} checked={!checked} onChange={(value) => setChecked(!value)} />
        </View>
      </Specimen>
      <Specimen name="CheckRow hint trailing (a control at the end; the hover is the whole row, the control in it)">
        <View>
          <CheckRow
            size="small"
            value="2 tbsp"
            label={t('catalog.sampleIngredient')}
            hint={t('form.optionalHint')}
            checked={checked}
            onChange={setChecked}
            trailing={
              checked ? (
                <Stepper
                  size="small"
                  value={amount}
                  onChange={setAmount}
                  step={0.5}
                  min={0.5}
                  max={2}
                  format={(value) => formatPartQuantity('', value, language)}
                  label={t('form.stepIngredientsAmount', { name: t('catalog.sampleIngredient') })}
                  decreaseLabel={t('form.stepIngredientsLess', { name: t('catalog.sampleIngredient') })}
                  increaseLabel={t('form.stepIngredientsMore', { name: t('catalog.sampleIngredient') })}
                />
              ) : null
            }
          />
        </View>
      </Specimen>
      <Specimen name="CheckRow trailing={null} (no control, but the same 44px row and corners as one with a stepper)">
        <View>
          <CheckRow size="small" value="2 tbsp" label={t('catalog.sampleIngredient')} checked={checked} onChange={setChecked} trailing={null} />
        </View>
      </Specimen>
      <Specimen name="CheckRow valueWeight=&quot;regular&quot; (a grocery: the amount reads as part of the name; ticked rows turn muted)">
        <View>
          <CheckRow size="small" valueWeight="regular" value="500 g" label={t('catalog.sampleIngredient')} checked={checked} onChange={setChecked} />
          <CheckRow size="small" valueWeight="regular" value="2" label={t('catalog.sampleIngredient')} checked={!checked} onChange={(value) => setChecked(!value)} />
        </View>
      </Specimen>
      <Specimen name="CheckRow trailingSize=&quot;row&quot; with IconButton size=&quot;row&quot; (28px buttons in a 36px row; their hover follows the row's corners)">
        <View>
          <CheckRow
            size="small"
            valueWeight="regular"
            value="2"
            label={t('catalog.sampleIngredient')}
            checked={checked}
            onChange={setChecked}
            trailingSize="row"
            trailing={
              // Shown while the row is hovered, as on the grocery list with a mouse
              <View {...hoverGroup.reveal} style={styles.rowButtons}>
                <IconButton size="row" tone="muted" icon={PencilSimpleIcon} label={t('groceries.edit', { name: t('catalog.sampleIngredient') })} onPress={noop} />
                <IconButton size="row" tone="muted" icon={XIcon} label={t('groceries.removeItem')} onPress={noop} />
              </View>
            }
          />
        </View>
      </Specimen>
      <Specimen name="CheckRow, default size, trailingSize=&quot;row&quot; with IconButton size=&quot;row&quot; (28px buttons in a 48px row, 10px on every side)">
        <View>
          <CheckRow
            valueWeight="regular"
            value="2"
            label={t('catalog.sampleIngredient')}
            checked={checked}
            onChange={setChecked}
            trailingSize="row"
            trailing={
              // Shown while the row is hovered, as on the grocery list with a mouse
              <View {...hoverGroup.reveal} style={styles.rowButtons}>
                <IconButton size="row" tone="muted" icon={PencilSimpleIcon} label={t('groceries.edit', { name: t('catalog.sampleIngredient') })} onPress={noop} />
                <IconButton size="row" tone="muted" icon={XIcon} label={t('groceries.removeItem')} onPress={noop} />
              </View>
            }
          />
        </View>
      </Specimen>
      <Specimen name="CheckRow with a long label (the mark stays beside the first line)">
        <View style={styles.narrow}>
          <CheckRow size="small" valueWeight="regular" value="1" label={t('catalog.sampleLongIngredient')} checked={checked} onChange={setChecked} />
        </View>
      </Specimen>
      <Specimen name="CheckRow mixed (over a list: some ticked shows a dash; ticking it ticks all)">
        <SelectAllSpecimen />
      </Specimen>
      <Specimen name="Stepper step format (amounts that aren't whole numbers; a label in the middle, not a field)">
        <Stepper
          size="small"
          value={amount}
          onChange={setAmount}
          step={0.5}
          min={0.5}
          max={2}
          format={(value) => formatPartQuantity('', value, language)}
          label={t('form.stepIngredientsAmount', { name: t('catalog.sampleIngredient') })}
          decreaseLabel={t('form.stepIngredientsLess', { name: t('catalog.sampleIngredient') })}
          increaseLabel={t('form.stepIngredientsMore', { name: t('catalog.sampleIngredient') })}
        />
      </Specimen>
      <Specimen name="StepIngredientsLine (TextLink: an action written into a line of text)">
        <StepIngredientsLine unitLanguage={language} ingredients={catalogIngredients} links={links} onOpen={() => setSheet(true)} />
        <StepIngredientsLine unitLanguage={language} ingredients={catalogIngredients} links={[]} onOpen={() => setSheet(true)} />
      </Specimen>
      <Specimen name="ScaleAmountsLine (under the form's ingredients heading: scale when the servings changed, then undo)">
        <ScaleAmountsLine state="offer" servings={8} onPress={() => {}} />
        <ScaleAmountsLine state="scaled" servings={8} onPress={() => {}} />
      </Specimen>
      <Specimen name="TextLink role=link (a website, like the source of a recipe)">
        <Text variant="hint">
          {t('detail.sourceLabel')} <TextLink role="link" label="example.com" onPress={noop} />
        </Text>
      </Specimen>
      <Specimen name="Highlight (words just added by themselves: into the text color and back)">
        <Text variant="hint">
          <Highlight key={flash} play={flash > 0}>
            {t('catalog.sampleIngredient')}
          </Highlight>
          {`, ${t('catalog.sampleStep')}`}
        </Text>
        <Button variant="secondary" size="small" label={t('catalog.replay')} onPress={() => setFlash((value) => value + 1)} />
      </Specimen>
      <Specimen name="TextField footer (under a hairline; its room opens and closes; onFooterPress: a tap anywhere under the hairline)">
        <Toggle size="small" label={t('catalog.visible')} value={footerShown} onChange={setFooterShown} />
        <TextField
          multiline
          leading="1"
          accessibilityLabel={t('form.stepLabel', { number: 1 })}
          defaultValue={t('catalog.sampleStep')}
          footer={footerShown ? <StepIngredientsLine unitLanguage={language} ingredients={catalogIngredients} links={links} onOpen={() => setSheet(true)} /> : undefined}
          onFooterPress={() => setSheet(true)}
        />
      </Specimen>
      <Specimen name="StepIngredientsSheet (what a step uses; the oil is shared with another step)">
        <Button variant="secondary" label={t('form.stepIngredientsChange')} onPress={() => setSheet(true)} />
        <SheetPresence>
          {sheet ? (
            <StepIngredientsSheet
              stepIndex={1}
              text={t('catalog.sampleStep')}
              ingredients={catalogIngredients}
              allLinks={[[{ ingredientId: 'c-oil', amount: 1 }], links]}
              unitLanguage={language}
              onChange={setLinks}
              onClose={() => setSheet(false)}
            />
          ) : null}
        </SheetPresence>
      </Specimen>
      <Specimen name="Notes (plain text under a heading, with the small secondary button below it: Edit, or Add a note with a plus while there are none) · NotesSheet">
        <View style={{ gap: spacing.s }}>
          <Text variant="heading">{t('detail.notes')}</Text>
          {notes ? <Text>{notes}</Text> : <Text variant="hint">{t('detail.notesEmpty')}</Text>}
          <View style={{ marginTop: spacing.xs }}>
            <Button
              variant="secondary"
              size="small"
              fit
              icon={notes ? PencilSimpleIcon : PlusIcon}
              label={notes ? t('detail.edit') : t('detail.notesAdd')}
              onPress={() => setNotesSheet(true)}
            />
          </View>
        </View>
        <SheetPresence>
          {notesSheet ? (
            <NotesSheet
              initial={notes}
              onSave={(next) => {
                setNotes(next);
                setNotesSheet(false);
              }}
              onClose={() => setNotesSheet(false)}
            />
          ) : null}
        </SheetPresence>
      </Specimen>
      <Specimen name="StarRating (five stars; the current star again clears it) · without onChange: shown only, one star and the number, for a row's picture">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.s }}>
          <Text variant="label">{t('detail.rating')}</Text>
          <StarRating value={rating} onChange={setRating} label={t('detail.rating')} starLabel={(count) => t('detail.ratingStar', { count })} />
        </View>
        <View style={styles.row}>
          {[1, 2, 3, 4, 5].map((stars) => (
            <StarRating key={stars} value={stars} label={t('detail.ratingShown', { count: stars })} />
          ))}
        </View>
      </Specimen>
      <Specimen name="DragHandle + useReorder (drag a handle, or press the arrow keys on it; the others glide aside)">
        <ReorderDemo />
      </Specimen>
      <Specimen name="Toggle (default and small; the switch first, then its label)">
        <Toggle label={t('cook.mode')} value={on} onChange={setOn} />
        <Toggle size="small" icon={ChefHatFaceIcon} label={t('cook.mode')} value={on} onChange={setOn} />
      </Specimen>
      <Specimen name="StepRow cooking (large type) and cooking wide (from 900px)">
        <StepRow cooking label={t('detail.step', { number: 1 })} text={t('catalog.sampleStep')} />
        <Divider tight />
        <StepRow cooking wide label={t('detail.step', { number: 2 })} text={t('catalog.sampleStep')} />
      </Specimen>
    </>
  );
}

/** A question and its answers: answering brings the next card up, "Go back" the last one in from its side. */
function QuestionCatalog() {
  const { t } = useLanguage();
  const card = useRef<QuestionCardRef>(null);
  const [given, setGiven] = useState<CardSide[]>([]);
  const [from, setFrom] = useState<'below' | CardSide>('below');
  const [ticked, setTicked] = useState(true);
  const answer = async (side: CardSide) => {
    await card.current?.leave(side);
    setFrom('below');
    setGiven((before) => [...before, side]);
  };
  const adding = given.length % 2 === 1;
  return (
    <>
      <Specimen name="QuestionCard question reason (answer it: it slides off to the answer's side and the next one comes up)">
        <QuestionCard
          ref={card}
          cardKey={String(given.length)}
          from={from}
          question={adding ? t('tagTidy.newQuestion', { tag: 'one pot' }) : t('tagTidy.removeQuestion', { tag: 'dinner' })}
          reason={t('tagTidy.removeMany', { count: 14 })}
        >
          {adding ? <CheckRow size="small" done={false} label={t('catalog.backLineRecipe')} checked={ticked} onChange={setTicked} /> : <Text numberOfLines={1}>{t('catalog.backLineRecipe')}</Text>}
        </QuestionCard>
        <AnswerDock placement="inline" compact={false} no={{ label: t('tagTidy.removeNo'), onPress: () => answer('left') }} yes={{ label: t('tagTidy.removeYes'), onPress: () => answer('right') }} />
        {given.length ? (
          <Button
            variant="text"
            size="small"
            label={t('tagTidy.goBack')}
            onPress={() => {
              setFrom(given[given.length - 1]);
              setGiven(given.slice(0, -1));
            }}
          />
        ) : null}
      </Specimen>
      <Specimen name='AnswerDock steps="inHeading" (Back and Next in the row of the heading of a step from 640px, the first step has only Next; on a phone steps="overTabs" docks them over the tabs, a third and two thirds)'>
        <AnswerDock steps="inHeading" yes={{ label: t('catalog.next'), onPress: noop, disabled: true }} />
        <AnswerDock steps="inHeading" no={{ label: t('common.back'), onPress: noop }} yes={{ label: t('catalog.next'), onPress: noop, hint: 'Ctrl+Enter' }} />
        <AnswerDock steps="inHeading" no={{ label: t('common.back'), onPress: noop }} yes={{ label: t('justCook.chat.answers.others'), onPress: noop, quiet: true }} />
        <AnswerDock steps="overTabs" placement="inline" no={{ label: t('common.back'), onPress: noop }} yes={{ label: t('justCook.chat.answers.others'), onPress: noop, quiet: true, busy: true }} />
        <AnswerDock steps="overTabs" placement="inline" no={{ label: t('common.back'), onPress: noop }} yes={{ label: t('catalog.next'), onPress: noop }} />
      </Specimen>
      <Specimen name='AnswerDock placement="inline" compact (on a phone: docked at the bottom over the same fade as PageSubmit)'>
        <AnswerDock placement="inline" compact no={{ label: t('tagTidy.mergeNo'), onPress: noop }} yes={{ label: t('tagTidy.mergeYes'), onPress: noop }} />
      </Specimen>
      <Specimen name="AnswerDock error (an answer that couldn't be stored)">
        <AnswerDock placement="inline" compact error={t('form.saveFailed')} no={{ label: t('tagTidy.removeNo'), onPress: noop }} yes={{ label: t('tagTidy.removeYes'), onPress: noop }} />
      </Specimen>
      <Specimen name="AnswerDock disabled (nothing to answer yet, or nothing ticked)">
        <AnswerDock placement="inline" compact={false} no={{ label: t('tagTidy.addNo'), onPress: noop }} yes={{ label: t('tagTidy.addYes'), onPress: noop, disabled: true }} />
      </Specimen>
    </>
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
      <Specimen name="Presence (a new item fades in as its room opens; a removed one fades as its room closes)">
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
  const [tallSheet, setTallSheet] = useState(false);
  const [ingredients, setIngredients] = useState<Ingredient[]>([
    { id: 'sample-1', amount: 400, unit: 'g', name: t('catalog.sampleIngredient') },
    { id: 'sample-2', amount: 2, unit: 'tbsp', name: t('catalog.sampleIngredient'), group: t('catalog.sampleGroup') },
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
      <Specimen name="TextField note with a TextLink (its lines as Text variant=hint; the Add page's line about the browser extension)">
        <TextField
          label={t('add.linkLabel')}
          placeholder={t('importLink.placeholder')}
          note={
            <>
              <Text variant="hint">{t('add.linkHint')}</Text>
              <Text variant="hint">
                {t('add.extensionHint', { link: '\u0000' }).split('\u0000')[0]}
                <TextLink role="link" label={t('add.extensionLink', { browser: 'Chrome' })} onPress={noop} />
                {t('add.extensionHint', { link: '\u0000' }).split('\u0000')[1]}
              </Text>
            </>
          }
        />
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
      <Specimen name="Field shortcut (a keycap after the hint: the cover photo's label once it has a photo, with a real keyboard)">
        <Field label={t('form.photo')} hint={t('form.photoPasteReplace')} shortcut="⌘V">
          <Divider tight />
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
      <Specimen name="AddButton besideChecks">
        <View style={{ gap: spacing.xs }}>
          <AddButton besideChecks label={t('cookbooks.new')} onPress={noop} />
          <CheckRow size="small" label={t('catalog.sampleTitle')} checked done={false} onChange={noop} />
        </View>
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
        <SheetPresence>
          {sheet ? (
            <Sheet onClose={() => setSheet(false)} closeLabel={t('common.close')}>
              <Text variant="cardTitle">{t('catalog.sampleTitle')}</Text>
              <Text>{t('catalog.sampleStep')}</Text>
              <Button label={t('form.done')} onPress={() => setSheet(false)} />
            </Sheet>
          ) : null}
        </SheetPresence>
      </Specimen>
      <Specimen name="Sheet tall · WebWindow (a page the person works in: as tall as it can be, the site in a rounded window with its address; on the web a made-up page stands in) · OpenPageSheet">
        <Button variant="secondary" label={t('catalog.openTallSheet')} onPress={() => setTallSheet(true)} />
        <View style={{ height: 260 }}>
          <WebWindow url="https://www.example.com/recipes/lemon-pasta" onPage={ignorePage} preview={atlasPage(true)} />
        </View>
        <SheetPresence>
          {tallSheet ? (
            <OpenPageSheet
              url="https://www.example.com/recipes/lemon-pasta"
              tags={async () => []}
              onClose={() => setTallSheet(false)}
              onTakePhotos={() => setTallSheet(false)}
              onImported={async () => setTallSheet(false)}
            />
          ) : null}
        </SheetPresence>
      </Specimen>
      <Specimen name="IngredientEditor (each ingredient a field; Add group, the + on a group's title, or Enter on a line ending in a colon starts a group)">
        <IngredientEditor ingredients={ingredients} onChange={setIngredients} unitLanguage={language} />
      </Specimen>
    </>
  );
}

const ignorePage = () => {};

/** One Button whose props can be switched, to see every combination. */
/** The button after it has done its thing: the icon is answered by a drawn check, the label and the length stay. */
function ConfirmedButton() {
  const { t } = useLanguage();
  const [confirmed, setConfirmed] = useState(false);
  const confirm = () => {
    setConfirmed(true);
    setTimeout(() => setConfirmed(false), 2000);
  };
  return (
    <Specimen name="Button confirmed · IconButton framed confirmed (press one: the icon turns into a check for two seconds)">
      <Button
        variant="secondary"
        size="small"
        fit
        icon={CopyIcon}
        confirmed={confirmed}
        label={t('detail.copy')}
        onPress={confirm}
      />
      <IconButton framed size="small" icon={CopyIcon} confirmed={confirmed} label={t('detail.copy')} onPress={confirm} />
    </Specimen>
  );
}

/** The toast itself floats at the bottom of the page (see ComponentsScreen) and stays for `motion.toast`. */
function ToastPlayground({ onShow, onShowAction }: { onShow: () => void; onShowAction: () => void }) {
  const { t } = useLanguage();
  return (
    <>
      <Specimen name={`Toast title text (stays ${motion.toast / 1000} s, then sinks away)`}>
        <Button variant="secondary" size="small" fit label={t('catalog.toastShow')} onPress={onShow} />
      </Specimen>
      <Specimen name="Toast action (one thing to do about what happened, e.g. Undo; only the action takes presses)">
        <Button variant="secondary" size="small" fit label={t('catalog.toastShowAction')} onPress={onShowAction} />
      </Specimen>
    </>
  );
}

function ButtonPlayground() {
  const { t } = useLanguage();
  const [variant, setVariant] = useState<ButtonVariant>('primary');
  const [size, setSize] = useState<ControlSize>('default');
  const [withIcon, setWithIcon] = useState(true);
  const [disabled, setDisabled] = useState(false);
  const [fit, setFit] = useState(false);

  const name = [`Button variant="${variant}"`, size === 'small' && 'size="small"', withIcon && 'icon', fit && 'fit', disabled && 'disabled']
    .filter(Boolean)
    .join(' ');

  return (
    <Specimen name={t('catalog.playground')}>
      <Card style={styles.playground}>
        <Text variant="hint" style={styles.caption}>
          {name}
        </Text>
        <Button variant={variant} size={size} icon={withIcon ? PlusIcon : undefined} label={t('list.add')} onPress={noop} disabled={disabled} fit={fit} />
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
        <Toggle label={t('catalog.fit')} value={fit} onChange={setFit} />
        <Toggle label={t('catalog.disabled')} value={disabled} onChange={setDisabled} />
      </Card>
    </Specimen>
  );
}

/** The bar's title, to see it arrive, go and cut off a long one. */
function BarTitlePlayground() {
  const { t } = useLanguage();
  const [visible, setVisible] = useState(true);
  const [long, setLong] = useState(false);

  return (
    <Specimen name="BarTitle (the bar's title once LargeTitle has scrolled out of view)">
      <Card style={styles.playground}>
        <View style={styles.barTitleFrame}>
          <BarTitle title={long ? t('catalog.longTitle') : t('catalog.typeSample')} visible={visible} />
        </View>
      </Card>
      <Card style={styles.toggles}>
        <Toggle label={t('catalog.visible')} value={visible} onChange={setVisible} />
        <Toggle label={t('catalog.long')} value={long} onChange={setLong} />
      </Card>
    </Specimen>
  );
}

/** One IconButton whose props can be switched. */
function IconButtonPlayground() {
  const { t } = useLanguage();
  const [tone, setTone] = useState<(typeof iconTones)[number]>('default');
  const [size, setSize] = useState<ControlSize | 'row'>('default');
  const [filled, setFilled] = useState(false);
  const [floating, setFloating] = useState(false);
  const [framed, setFramed] = useState(false);
  const [held, setHeld] = useState(false);
  const [on, setOn] = useState(false);
  const [inField, setInField] = useState(false);
  const [docked, setDocked] = useState(false);

  const name = ['IconButton', tone === 'muted' && 'tone="muted"', size !== 'default' && `size="${size}"`, filled && 'filled', floating && 'floating', framed && 'framed', held && 'held', on && 'on', inField && 'inField', docked && 'docked']
    .filter(Boolean)
    .join(' ');

  return (
    <Specimen name={t('catalog.playground')}>
      <Card style={styles.playground}>
        <Text variant="hint" style={styles.caption}>
          {name}
        </Text>
        <IconButton icon={PlusIcon} label={t('list.add')} onPress={noop} tone={tone} size={size} filled={filled} floating={floating} framed={framed} held={held} on={on} inField={inField} docked={docked} />
      </Card>
      <ListGroup accessibilityRole="radiogroup">
        {iconTones.map((value) => (
          <ListRow key={value} title={value} accessory="radio" selected={tone === value} onPress={() => setTone(value)} />
        ))}
      </ListGroup>
      <ListGroup accessibilityRole="radiogroup">
        {[...controlSizes, 'row' as const].map((value) => (
          <ListRow key={value} title={value} accessory="radio" selected={size === value} onPress={() => setSize(value)} />
        ))}
      </ListGroup>
      <Card style={styles.toggles}>
        <Toggle label={t('catalog.filled')} value={filled} onChange={setFilled} />
        <Toggle label={t('catalog.floating')} value={floating} onChange={setFloating} />
        <Toggle label={t('catalog.held')} value={held} onChange={setHeld} />
        <Toggle label="framed" value={framed} onChange={setFramed} />
        <Toggle label="on" value={on} onChange={setOn} />
        <Toggle label="inField" value={inField} onChange={setInField} />
        <Toggle label="docked" value={docked} onChange={setDocked} />
      </Card>
    </Specimen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const register = useContext(RegistryContext);
  const shown = useContext(ShownContext);
  useEffect(() => register(title, null), [register, title]);
  // Hidden rather than left out, so what it holds stays registered for the index
  const hidden = !shown.has(sectionKey(title));
  return (
    <SectionContext.Provider value={title}>
      {/* The test ids let `npm run ui:mock-kit` copy every specimen out as HTML for mocks (scripts/ui/mock-kit.mjs) */}
      <View testID={`kit-section:${title}`} style={[styles.section, hidden ? styles.hidden : null]}>
        <Text variant="heading">{title}</Text>
        {children}
      </View>
    </SectionContext.Provider>
  );
}

function Specimen({ name, children }: { name: string; children: ReactNode }) {
  const register = useContext(RegistryContext);
  const section = useContext(SectionContext);
  useEffect(() => register(section, name), [register, section, name]);
  return (
    <View testID={`kit-specimen:${name}`} style={styles.specimen}>
      <Text variant="hint" style={styles.caption}>
        {name}
      </Text>
      <View testID="kit-specimen-body" style={styles.specimen}>
        {children}
      </View>
    </View>
  );
}


/**
 * A tab page's shrinking title at rest, moved up to even room, halfway and shrunk (`Screen shrinkingTitle` moves it with the page's scroll),
 * with the grocery list's ⋯ at the end of its line.
 */
function ShrinkingTitleSpecimens() {
  const { t } = useLanguage();
  const size = useShrinkingTitleSize();
  const [values] = useState(() => [0, size.lift, (size.lift + size.fold) / 2, size.fold].map((y) => new Animated.Value(y)));
  const names = ['at rest', 'moved up, the room above and under it even', 'halfway shrunk', 'shrunk into the bar, the sheet’s corners under it'];
  return (
    <>
      {values.map((scrollY, index) => (
        <Specimen key={names[index]} name={`ShrinkingTitle · ${names[index]}`}>
          <View style={{ height: size.top + SheetCorners.size, backgroundColor: colors.background }}>
            <ShrinkingTitle
              title={t('groceries.title')}
              trailing={<Menu label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), onPress: noop }]} />}
              scrollY={scrollY}
              timeline={null}
              width={0}
            />
          </View>
        </Specimen>
      ))}
      {[t('catalog.titleChoiceShort'), t('catalog.titleChoiceLong')].map((name) => (
        <Specimen key={name} name={`ShrinkingTitle · ${t('catalog.titleChoice')}`}>
          <View style={{ height: size.top + SheetCorners.size, backgroundColor: colors.background }}>
            <ShrinkingTitle
              title={name}
              menu={{ label: t('spaces.choose'), onPress: noop }}
              trailing={<Menu label={t('detail.more')} closeLabel={t('common.close')} actions={[{ label: t('detail.edit'), onPress: noop }]} />}
              scrollY={values[0]}
              timeline={null}
              width={0}
            />
          </View>
        </Specimen>
      ))}
      <Specimen name="SheetCorners (the sheet's top corners kept round where its edge has scrolled under a bar: two squares in the frame's color with a quarter circle cut out, here over the sheet's color)">
        <View style={{ height: 2 * SheetCorners.size, backgroundColor: colors.background }}>
          <SheetCorners />
        </View>
      </Specimen>
      <Specimen name="SheetEnd (the end of the page's sheet over the tabs, which TabBar draws over the page: the frame with the sheet's round bottom corners, SheetCorners end; here over the sheet's color)">
        <View style={{ height: 160, justifyContent: 'flex-end', backgroundColor: colors.background }}>
          <SheetEnd height={floating.gap + floating.barHeight + floating.bottom} />
        </View>
      </Specimen>
    </>
  );
}

/** The dish drawings over their centre cross, as big as on a recipe page beside the text. */
const dishCrossSize = 96;

const styles = StyleSheet.create({
  onFrame: { backgroundColor: colors.frame, padding: spacing.l, borderRadius: radius.medium },
  opening: { height: 260, overflow: 'hidden' },
  dishCross: { width: dishCrossSize, height: dishCrossSize, alignItems: 'center', justifyContent: 'center' },
  dishCrossH: { position: 'absolute', left: 0, right: 0, top: dishCrossSize / 2, height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
  dishCrossV: { position: 'absolute', top: 0, bottom: 0, left: dishCrossSize / 2, width: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
  dishRows: { flexDirection: 'row', flexWrap: 'wrap' },
  dishRow: { width: 220 },
  // A column as narrow as a small phone's, so a long label wraps
  narrow: { maxWidth: 300 },
  rowButtons: { flexDirection: 'row', gap: 2 },
  iconRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.m },
  drawingRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.l },
  drawingItem: { alignItems: 'center', gap: spacing.xs },
  content: { gap: spacing.xl },
  hidden: { display: 'none' },
  sideNavFrame: { maxWidth: 280 },
  deviceFrame: { width: 390, height: 420 },
  panesFrame: { height: 160, borderWidth: 1, borderColor: colors.border, borderRadius: radius.small, overflow: 'hidden' },
  paneText: { padding: spacing.l },
  section: { gap: spacing.l },
  // What hangs from the window's bottom hangs from this instead: a browser counts `fixed` from a transformed view
  ownWindow: { gap: spacing.s, transform: [{ translateX: 0 }] },
  specimen: { gap: spacing.s },
  caption: { fontSize: 12, lineHeight: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.s },
  // What the inverse buttons sit on: a timer that is up
  onAccent: { backgroundColor: colors.accent, padding: spacing.m, borderRadius: radius.medium },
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
  // As narrow as the room between the buttons of a phone's bar
  barTitleFrame: { flexDirection: 'row', maxWidth: 240 },
});

/** The tab bar in both looks, pressable, with a count on one tab. */
function SelectAllSpecimen() {
  const { t } = useLanguage();
  const names = [t('catalog.sampleIngredient'), t('tabs.groceries')];
  const [ticked, setTicked] = useState([true, false]);
  const all = ticked.every(Boolean);
  return (
    <View>
      <CheckRow
        label={t('groceries.selectAll')}
        checked={all}
        mixed={!all && ticked.some(Boolean)}
        done={false}
        onChange={() => setTicked(ticked.map(() => !all))}
      />
      <Divider tight />
      {names.map((name, index) => (
        <CheckRow
          key={name}
          label={name}
          checked={ticked[index]}
          done={false}
          onChange={(on) => setTicked(ticked.map((value, other) => (other === index ? on : value)))}
        />
      ))}
    </View>
  );
}

function ComposerPlayground() {
  const { t } = useLanguage();
  const [text, setText] = useState('');
  const [added, setAdded] = useState<string[]>([]);
  const typed = text.trim().toLowerCase();
  const names = [t('catalog.sampleIngredient'), t('tabs.groceries')];
  const suggestions = names
    .filter((name) => name.toLowerCase().includes(typed))
    .map((name, index) => {
      const at = name.toLowerCase().indexOf(typed);
      return {
        key: name,
        label: name,
        icon: added.includes(name) ? CheckIcon : index === 0 ? ClockIcon : PlusIcon,
        detail: index === 0 ? '500 g' : undefined,
        match: typed ? ([at, at + typed.length] as [number, number]) : null,
      };
    });
  const props = {
    placement: 'inline' as const,
    value: text,
    onChangeText: setText,
    onClose: noop,
    doneLabel: t('groceries.done'),
    placeholder: t('groceries.placeholder'),
  };
  return (
    <>
      <Specimen name='Composer placement="inline" (docked on the keyboard on a page: slides up, no dark layer; the round + or Return adds and keeps it open; Done or a swipe down on its top closes it; suggestions with what kind they are, the typed part bold; one already added is chosen, green with a check, and tapping it takes it off)'>
        <View>
          {added.length ? <Text variant="hint">{added.join(' · ')}</Text> : null}
          <Composer
            {...props}
            title={t('groceries.addTitle')}
            onSubmit={() => {
              if (text.trim()) setAdded([...added, text.trim()]);
              setText('');
            }}
            submitLabel={t('groceries.submit')}
            suggestions={suggestions}
            chosenSuggestions={added}
            onSuggestion={(name) => setAdded(added.includes(name) ? added.filter((other) => other !== name) : [...added, name])}
          />
        </View>
      </Specimen>
      <Specimen name="Composer editing (one thing: a bin before the field, the round button saves with a check)">
        <Composer
          {...props}
          value="500 g flour"
          title={t('groceries.editTitle')}
          onSubmit={noop}
          submitLabel={t('groceries.save')}
          editing={{ removeLabel: t('groceries.removeItem'), onRemove: noop }}
        />
      </Specimen>
    </>
  );
}

/** The pieces of a list one writes in, like the grocery list: the line, its suggestions, the swipe, the fold. */
/** A labelled line that folds, with its state, for the catalog. */
function FoldDivider({ plain = false }: { plain?: boolean }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((current) => !current);
  if (plain) return <FoldLabel label={t('groceries.tickedSection')} open={open} onToggle={toggle} />;
  return <Divider label={t('groceries.tickedSection')} align="start" fold={{ open, onToggle: toggle }} />;
}

function ListWritingPlayground() {
  const { t } = useLanguage();
  const [line, setLine] = useState('');
  const [rows, setRows] = useState(() => [
    { id: 1, name: t('catalog.sampleIngredient') },
    { id: 2, name: t('catalog.sampleLongIngredient') },
  ]);
  const [done, setDone] = useState<number[]>([]);
  const [highlighted, setHighlighted] = useState<number | null>(0);
  const [open, setOpen] = useState(false);
  // The docked line over the catalog: hidden, at rest, or with chips over it as while writing
  const [dock, setDock] = useState<'off' | 'rest' | 'chips' | 'search' | 'words' | 'message'>('off');
  const [searchText, setSearchText] = useState('');
  const typed = line.trim();
  const name = t('catalog.sampleIngredient');
  const ghost = typed && name.toLowerCase().startsWith(typed.toLowerCase()) && name.length > typed.length ? name.slice(typed.length) : undefined;
  const add = (text: string) => {
    if (text.trim()) setRows((current) => [...current, { id: Math.max(0, ...current.map((row) => row.id)) + 1, name: text.trim() }]);
    setLine('');
  };
  const cardRows = [
    { key: 'typed', label: typed || name.slice(0, 2).toLowerCase() },
    { key: 'name', label: name, match: [0, Math.min(2, name.length)] as [number, number] },
    { key: 'on', label: t('tabs.groceries'), onList: true, note: t('groceries.onListNote') },
  ];
  return (
    <>
      <Specimen name="ListLine (the empty line at the end of a list: a dashed box with a plus, no frame or ring, only the caret; Return adds what was typed, Tab or → at the end takes the faint rest of a name; Backspace on the empty line goes to the line above)">
        <View style={styles.narrow}>
          {rows.map((row) => (
            <SwipeAway key={row.id} removeLabel={t('groceries.removeItem')} onRemove={() => setRows((current) => current.filter((other) => other.id !== row.id))}>
              <CheckRow
                size="small"
                label={row.name}
                valueWeight="regular"
                checked={done.includes(row.id)}
                onChange={(checked) => setDone((current) => (checked ? [...current, row.id] : current.filter((other) => other !== row.id)))}
              />
            </SwipeAway>
          ))}
          <ListLine
            value={line}
            onChangeText={setLine}
            placeholder={rows.length ? t('groceries.addLine') : t('groceries.emptyLine')}
            ghost={ghost}
            tabLabel={t('groceries.keyTab')}
            onReturn={() => add(line)}
            onTab={() => {
              if (!ghost) return false;
              add(name);
              return true;
            }}
          />
        </View>
      </Specimen>
      <Specimen name='ListLine mark="open" (a line on the list being changed in place: its own box, unticked)'>
        <View style={styles.narrow}>
          <ListLine value={`400 g ${name}`} onChangeText={noop} placeholder={t('groceries.addLine')} mark="open" />
        </View>
      </Specimen>
      <Specimen name='ListLine mark="ticked" (a ticked row being changed: it keeps its check and its crossed-out, muted words)'>
        <View style={styles.narrow}>
          <ListLine value={name} onChangeText={noop} placeholder={t('groceries.addLine')} mark="ticked" />
        </View>
      </Specimen>
      <Specimen name='ListLine mark="search" · "write" trailing (on a paper of its own, DockedLine: a magnifier for a line that searches, a pencil for one that adds; a small control at the end, like the cross that clears a search or a word that adds, the room of a cross kept while it is away)'>
        <View style={[styles.narrow, { gap: spacing.s }]}>
          <ListLine value={name.slice(0, 3)} onChangeText={noop} placeholder={t('list.search')} mark="search" noHover trailing={<IconButton size="row" tone="muted" icon={XIcon} label={t('list.clearSearch')} onPress={noop} />} />
          <ListLine value="" onChangeText={noop} placeholder={t('groceries.emptyLine')} mark="write" noHover />
          <ListLine value={name.slice(0, 3)} onChangeText={noop} placeholder={t('groceries.emptyLine')} mark="write" noHover trailing={<Button variant="text" size="small" label={t('groceries.addWritten')} onPress={noop} />} />
        </View>
      </Specimen>
      <Specimen name='ListLine mark="message" · off (a line one writes to someone in, DockedLine: no mark, up to four lines, Return sends; off, there is nothing more to say today)'>
        <View style={[styles.narrow, { gap: spacing.s }]}>
          <ListLine value="" onChangeText={noop} placeholder={t('justCook.chat.placeholder')} mark="message" noHover />
          <ListLine value={`${t('justCook.chat.hello')} ${t('justCook.chat.where')}`} onChangeText={noop} placeholder={t('justCook.chat.placeholder')} mark="message" noHover />
          <ListLine value="" onChangeText={noop} placeholder={t('justCook.chat.off')} mark="message" noHover off />
        </View>
      </Specimen>
      <Specimen name="ListLine, empty list (its own sentence)">
        <View style={styles.narrow}>
          <ListLine value="" onChangeText={noop} placeholder={t('groceries.emptyLine')} />
        </View>
      </Specimen>
      <Specimen name='SwipeAway size="small" · "default", preview="held" · "ready" (swipe a row above to the left; past a third the bin grows and the phone ticks, letting go slides it off; short of it, it springs back)'>
        <View style={styles.narrow}>
          {(['small', 'default'] as const).map((size) =>
            (['held', 'ready'] as const).map((preview) => (
              <SwipeAway key={`${size}-${preview}`} size={size} preview={preview} enabled={false} removeLabel={t('groceries.removeItem')} onRemove={noop}>
                <CheckRow size={size} valueWeight="regular" label={name} checked={false} onChange={noop} />
              </SwipeAway>
            )),
          )}
        </View>
      </Specimen>
      <Specimen name="SuggestionCard (with a real keyboard, under the line: what was typed first, then the completion Tab takes, on the list already green; the highlight is what Return takes and moves only with a real mouse movement)">
        <SuggestionCard rows={cardRows} highlighted={highlighted} onHighlight={setHighlighted} onPick={setHighlighted} label={t('groceries.suggestions')} />
      </Specimen>
      <Specimen name="Keycap (after the faint rest of a name: Tab takes it)">
        <Keycap label={t('groceries.keyTab')} />
      </Specimen>
      <Specimen name="FoldLine (a small Toggle that shows or hides a part of the list, its switch lined up with the rows’ marks; the action at its end, always there)">
        <View style={styles.narrow}>
          <FoldLine
            label={t('groceries.tickedOff')}
            open={open}
            onToggle={() => setOpen((current) => !current)}
            action={{ label: t('groceries.clearTicked'), onPress: noop }}
          />
        </View>
      </Specimen>
      <Specimen name="DockedLine action · DockedSearch (the line docked at the sheet's end over the tab bar, looking like a TextField, on every device, the page's add action as the plus beside it with the same corners, IconButton docked, or with words the way on in a page's steps, or with an icon of its own what sends a message, its answers over it; DockedSearch is a page's search docked the same way on a phone, the cross clearing it; with a bar over it while the page is read (here the grocery list's switch, on the page's color); on an on-screen keyboard it rides on it with chips over it, the bar stepping aside; here it stays put, as no keyboard covers the window)">
        <View style={styles.ownWindow}>
          <View style={{ flexDirection: 'row', gap: spacing.s, flexWrap: 'wrap' }}>
            <Button variant="secondary" size="small" label={dock === 'off' ? t('catalog.showDockedLine') : t('catalog.hideDockedLine')} onPress={() => setDock((current) => (current === 'off' ? 'rest' : 'off'))} />
            {dock !== 'off' ? (
              <Button variant="secondary" size="small" label={dock === 'chips' ? t('catalog.dockedLineRest') : t('catalog.dockedLineChips')} onPress={() => setDock((current) => (current === 'chips' ? 'rest' : 'chips'))} />
            ) : null}
            {dock !== 'off' ? (
              <Button variant="secondary" size="small" label={dock === 'search' ? t('catalog.dockedLineRest') : t('catalog.dockedSearch')} onPress={() => setDock((current) => (current === 'search' ? 'rest' : 'search'))} />
            ) : null}
            {dock !== 'off' ? (
              <Button variant="secondary" size="small" label={dock === 'words' ? t('catalog.dockedLineRest') : t('catalog.next')} onPress={() => setDock((current) => (current === 'words' ? 'rest' : 'words'))} />
            ) : null}
            {dock !== 'off' ? (
              <Button variant="secondary" size="small" label={dock === 'message' ? t('catalog.dockedLineRest') : t('catalog.dockedLineMessage')} onPress={() => setDock((current) => (current === 'message' ? 'rest' : 'message'))} />
            ) : null}
          </View>
          {dock === 'search' ? (
            <DockedSearch
              value={searchText}
              onChangeText={setSearchText}
              placeholder={t('list.search')}
              clearLabel={t('list.clearSearch')}
              action={{ label: t('list.add'), onPress: noop }}
              filter={{ label: t('filters.open'), on: Boolean(searchText), onPress: noop }}
            />
          ) : dock === 'message' ? (
            <DockedLine
              followsTabs={false}
              onKeyboard={false}
              action={{ label: t('justCook.chat.send'), icon: ArrowUpIcon, onPress: noop }}
              chips={{ all: true, options: (['surprise', 'choose', 'good', 'ideas', 'others'] as const).map((key) => ({ key, label: t(`justCook.chat.answers.${key}`) })), onSelect: noop }}
            >
              <ListLine value={name} onChangeText={noop} placeholder={t('justCook.chat.placeholder')} mark="message" noHover />
            </DockedLine>
          ) : dock !== 'off' ? (
            <DockedLine followsTabs={false}
              onKeyboard={dock === 'chips'}
              action={dock === 'words' ? { label: t('catalog.next'), words: true, onPress: noop } : { label: t('groceries.add'), onPress: noop }}
              bar={<FoldLine label={t('groceries.tickedOff')} open={open} onToggle={() => setOpen((current) => !current)} />}
              chips={
                dock === 'chips'
                  ? {
                      options: [
                        { key: 'a', label: name, icon: ClockIcon },
                        { key: 'b', label: t('tabs.groceries'), icon: PlusIcon },
                        { key: 'c', label: t('catalog.sampleLongIngredient'), icon: ClockIcon },
                      ],
                      onSelect: noop,
                    }
                  : undefined
              }
            >
              <ListLine value={dock === 'chips' ? name.slice(0, 3) : ''} onChangeText={noop} placeholder={t('groceries.emptyLine')} mark="write" ghost={dock === 'chips' ? name.slice(3) : undefined} tabLabel={t('groceries.keyTab')} noHover />
            </DockedLine>
          ) : null}
        </View>
      </Specimen>
    </>
  );
}

/** Rows with their ⋯ menu, and selecting several: from "Select multiple" in a row's menu, or a long press. */
function SelectionPlayground() {
  const { t } = useLanguage();
  const rows = [
    { id: 'a', title: t('catalog.sampleTitle'), prepTime: 10, cookTime: 25, sourceNote: t('catalog.sampleSource') },
    { id: 'b', title: t('catalog.longTitle'), prepTime: 15, cookTime: null, sourceNote: '' },
    { id: 'c', title: t('catalog.sampleTitle'), prepTime: null, cookTime: null, sourceNote: '' },
  ];
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const toggle = (id: string) =>
    setSelected((current) => {
      if (!current) return current;
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  return (
    <>
      <Specimen name='MediaRow trailing revealTrailing onLongPress selected · RecipeRow menu (the ⋯ shows on hover or focus with a mouse, always on touch; "Select multiple" or a long press starts selecting, and the tick takes its place)'>
        <View style={styles.row}>
          <SelectionControls
            placement="inline"
            allSelected={selected?.size === rows.length}
            onToggleAll={() => setSelected(selected?.size === rows.length ? new Set() : new Set(rows.map((row) => row.id)))}
            onCancel={() => setSelected(null)}
            selectAllLabel={t('select.all')}
            selectNoneLabel={t('select.none')}
            selectAllShort={t('select.allShort')}
            selectNoneShort={t('select.noneShort')}
            cancelLabel={t('common.cancel')}
          />
        </View>
        <RowList
          items={rows}
          keyOf={(row) => row.id}
          renderItem={(row) => (
            <RecipeRow
              recipe={row}
              onPress={() => (selected ? toggle(row.id) : noop())}
              onLongPress={() => setSelected(new Set([row.id]))}
              selected={selected ? selected.has(row.id) : undefined}
              menu={
                <Menu
                  size="small"
                  tone="muted"
                  label={t('select.rowActions', { title: row.title })}
                  closeLabel={t('common.close')}
                  actions={[
                    { label: t('detail.edit'), icon: PencilSimpleIcon, onPress: noop },
                    { label: t('select.action'), icon: CheckCircleIcon, onPress: () => setSelected(new Set([row.id])) },
                    { label: t('detail.delete'), icon: TrashIcon, onPress: noop, destructive: true },
                  ]}
                />
              }
            />
          )}
        />
      </Specimen>
      <Specimen name="CheckMark (the tick of a CheckRow on its own, unticked and ticked)">
        <View style={styles.row}>
          <CheckMark checked={false} />
          <CheckMark checked />
        </View>
      </Specimen>
    </>
  );
}

function TabBarPlayground() {
  const { t } = useLanguage();
  const [selected, setSelected] = useState('recipes');
  const tabs = [
    { key: 'recipes', label: t('tabs.recipes'), icon: ForkKnifeIcon, selectedIcon: ForkKnifeFilledIcon },
    { key: 'cookbooks', label: t('tabs.cookbooks'), icon: BookIcon, selectedIcon: BookFilledIcon },
    { key: 'justCook', label: t('tabs.justCook'), icon: PotIcon, selectedIcon: PotFilledIcon },
    { key: 'groceries', label: t('tabs.groceries'), icon: BasketIcon, selectedIcon: BasketFilledIcon, badge: 12 },
    { key: 'settings', label: t('tabs.settings'), icon: SlidersHorizontalIcon, selectedIcon: SlidersFilledIcon },
  ];
  const barActions = [
    { key: 'cookbooks', label: t('select.addToCookbook'), icon: BookIcon, onPress: noop },
    { key: 'move', label: t('select.move'), icon: MoveToFolderIcon, onPress: noop, disabled: true },
    { key: 'delete', label: t('select.delete'), icon: TrashIcon, onPress: noop, destructive: true },
  ];
  return (
    <>
      <Specimen name='TabBar placement="inline" (a flat row of icons, centered, on the frame; the selected tab filled on a soft eucalyptus pill; the badge counts, e.g. what is left to buy; from 640px each names itself in a tooltip on hover)'>
        <View style={styles.onFrame}>
          <TabBar placement="inline" compact={false} tabs={tabs} selected={selected} onSelect={setSelected} />
        </View>
      </Specimen>
      <Specimen name='TabBar placement="inline" (a count over 99 stays inside its tab as 99+; a tab without selectedIcon keeps its line icon while selected)'>
        <View style={styles.onFrame}>
          <TabBar
            placement="inline"
            compact={false}
            tabs={tabs.map((tab) => (tab.key === 'groceries' ? { ...tab, badge: 120 } : tab.key === 'recipes' ? { ...tab, selectedIcon: undefined } : tab))}
            selected={selected}
            onSelect={setSelected}
          />
        </View>
      </Specimen>
      <Specimen name='TabBar placement="inline" compact actions (while selecting: the tabs make way for what can be done with the selection; a disabled one is faded)'>
        <View style={styles.onFrame}>
          <TabBar placement="inline" compact tabs={tabs} selected={selected} onSelect={setSelected} actions={barActions} />
        </View>
      </Specimen>
      <Specimen name='TabBar placement="inline" compact={false} actions'>
        <View style={styles.onFrame}>
          <TabBar placement="inline" compact={false} tabs={tabs} selected={selected} onSelect={setSelected} actions={barActions} />
        </View>
      </Specimen>
      <Specimen name='TooltipBubble (names an icon-only control; it appears at once above it on hover or keyboard focus, never on touch)'>
        <View style={{ height: 48, justifyContent: 'flex-end', alignItems: 'center' }}>
          <TooltipBubble label={t('tabs.cookbooks')} />
        </View>
      </Specimen>
    </>
  );
}

function SelectSample({ size, start = 'some' }: { size?: 'small'; start?: string }) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState(start);
  return (
    <Select
      size={size}
      changed={size === 'small' && selected !== 'some'}
      label={t('atlas.recipes')}
      closeLabel={t('common.close')}
      options={(['none', 'some', 'many'] as const).map((key) => ({ key, label: t(`atlas.data.${key}`) }))}
      selected={selected}
      onSelect={setSelected}
    />
  );
}

/** A short list to try dragging on. */
function ReorderDemo() {
  const { t } = useLanguage();
  const [items, setItems] = useState(['Mehl', 'Eier', 'Zucker', 'Butter']);
  const reorder = useReorder({
    keys: items,
    onMove: ([key], insert) =>
      setItems((list) => {
        const rest = list.filter((item) => item !== key);
        return [...rest.slice(0, insert), key, ...rest.slice(insert)];
      }),
  });
  return (
    <View>
      {items.map((item) => (
        <Animated.View key={item} {...reorder.row(item)}>
          <View style={{ paddingBottom: spacing.s }}>
            <Lifted on={reorder.lifted(item)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: spacing.m }}>
                <Text>{item}</Text>
                <DragHandle handle={reorder.handle(item)} label={t('form.moveItem', { name: item })} moveUpLabel={t('form.moveUp')} moveDownLabel={t('form.moveDown')} />
              </View>
            </Lifted>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

function FillNoticeCatalog() {
  const { t } = useLanguage();
  const [on, setOn] = useState(true);
  return (
    <Notice
      icon={ChefHatFaceIcon}
      filled
      title={on ? t('fill.titleMany', { count: 3 }) : t('fill.offTitle')}
      text={on ? `${t('fill.partDescription')}, ${t('fill.partCook')} ${t('fill.and')} ${t('fill.partIngredientOne')}. ${t('fill.markedBelow')}` : t('fill.offText', { count: 3 })}
    >
      <Toggle size="small" label={t('fill.switch')} value={on} onChange={setOn} />
    </Notice>
  );
}
