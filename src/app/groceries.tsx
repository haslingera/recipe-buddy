import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import {
  Appear,
  Card,
  CheckRow,
  Composer,
  Divider,
  EmptyState,
  HeaderActions,
  IconButton,
  Menu,
  PageHeader,
  Presence,
  Screen,
  Text,
  TextLink,
  useCompact,
  useFloatingLayout,
  useScreenVisit,
} from '@/components/ui';
import { hoverGroup, useHasTouch } from '@/components/ui/interaction';
import { usePageScroll } from '@/components/ui/scrollContext';
import { BasketIcon, CheckIcon, ClockIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { confirmDestructive } from '@/lib/confirm';
import { grocerySuggestions, newestLast, onList, type GroceryRow } from '@/lib/groceries';
import { dictionaryIn, groceryStaples } from '@/lib/groceryDictionary';
import { formatIngredientLine, groceryQuantity, parseIngredientLine } from '@/lib/ingredient';
import { shownIngredientName } from '@/lib/ingredientName';
import { forget, useBoughtBefore, useGroceries } from '@/lib/useGroceries';
import { useStayAwake } from '@/lib/useStayAwake';
import { colors, labelGap, pagePadding, spacing } from '@/theme';

/**
 * The grocery list: what is still to buy (the last added on top), then what is ticked off. Pressing a row ticks it and
 * it moves down at once; "Remove" takes the ticked ones off for good. The floating + opens a panel on the keyboard that
 * takes one line after another ("500 g flour"), with suggestions to tap: things bought before and a dictionary of
 * groceries. Holding a row (or, with a mouse, its pencil) edits it in the same panel. The screen stays on while it is open.
 */
export default function GroceriesScreen() {
  const compact = useCompact();
  const hasTouch = useHasTouch();
  const { t, language } = useLanguage();
  const visit = useScreenVisit();
  const { items, rows, add, tick, edit, remove } = useGroceries();
  const history = useBoughtBefore();
  // Adding (the panel on the keyboard), or editing one row (by its key). The screen atlas can open it typing (see
  // src/lib/atlas/frame.web.ts); it stays open there, as only one of its frames can have the focus
  const [shownTyping] = useState(() => atlasScene('typing'));
  const [shownEditing, setShownEditing] = useState(() => atlasScene('editing'));
  const [composing, setComposing] = useState<{ editing: string | null } | null>(shownTyping ? { editing: null } : null);
  const [text, setText] = useState('');
  // On a phone what was ticked off is folded into one line at the top until it is asked for
  const [tickedOpen, setTickedOpen] = useState(() => atlasScene('tickedOpen'));
  const [composerHeight, setComposerHeight] = useState(0);
  const floatingLayout = useFloatingLayout();
  // Where the line of what was ticked off starts in the page, and whether it has scrolled past it (a phone)
  const [tickedTop, setTickedTop] = useState(0);
  const [pinned, setPinned] = useState(false);
  const editing = composing?.editing ? (rows?.open.find((row) => row.key === composing.editing) ?? rows?.ticked.find((row) => row.key === composing.editing) ?? null) : null;

  // Kept on while shopping: only while this page is the one in front
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useStayAwake(focused);

  // On a phone there is nothing to see for editing, so a line under the list says how, until it has been done once
  const [editHint, setEditHint] = useState(() => !readFlag(editHintKey));
  const openEditor = (row: GroceryRow) => {
    setText(formatIngredientLine({ amount: row.amount, unit: row.unit, name: row.name }, language));
    setComposing({ editing: row.key });
  };
  const startEditing = (row: GroceryRow) => {
    if (editHint) {
      setEditHint(false);
      writeFlag(editHintKey);
    }
    openEditor(row);
  };
  const item = (row: GroceryRow) => ({
    key: row.key,
    node: (
      <CheckRow
        value={groceryQuantity(row, language) || undefined}
        label={shownIngredientName(row.name, Boolean(groceryQuantity(row, language)))}
        checked={row.ticked}
        // Ticking is what a row is for while shopping: it moves to the other section at once
        onChange={(checked) => tick(row, checked)}
        onLongPress={() => startEditing(row)}
        // With a mouse there is no holding: a pencil shows while the row is hovered
        trailing={
          hasTouch ? undefined : (
            <View {...hoverGroup.reveal}>
              <IconButton size="small" icon={PencilSimpleIcon} label={t('groceries.edit', { name: row.name })} onPress={() => startEditing(row)} />
            </View>
          )
        }
      />
    ),
  });

  // What is typed: its name part decides the suggestions, its amount goes along with a suggestion tapped
  const typed = parseIngredientLine(text);
  const dictionary = useMemo(() => dictionaryIn(language), [language]);
  const staples = useMemo(() => groceryStaples.map((entry) => entry[language]), [language]);
  const suggestions = useMemo(
    () => grocerySuggestions(history, dictionary, typed.amount === null ? text : typed.name, items ?? [], staples),
    [history, dictionary, staples, text, typed.amount, typed.name, items],
  );
  const close = () => {
    if (shownTyping) return;
    setComposing(null);
    setText('');
  };
  const submit = () => {
    if (editing) {
      if (typed.name) edit(editing, { name: typed.name, amount: typed.amount, unit: typed.unit });
      close();
      return;
    }
    if (!typed.name) return;
    add([{ name: typed.name, amount: typed.amount, unit: typed.unit, recipeId: null, recipeTitle: null }]);
    setText('');
  };
  const pick = (index: string) => {
    const entry = suggestions[Number(index)];
    if (!entry) return;
    // On the list already: tapping it again takes it off (unless an amount was typed, which adds that much)
    if (entry.onList && typed.amount === null) {
      remove(rows?.open.filter((row) => onList(entry.name, row.items)) ?? []);
      return;
    }
    add([
      {
        name: entry.name,
        // "2" and then milk: two in the unit it was bought in before; nothing typed: what was bought last time
        amount: typed.amount ?? entry.amount,
        unit: typed.amount === null ? (entry.amount === null ? '' : entry.unit) : typed.unit || entry.unit,
        recipeId: null,
        recipeTitle: null,
      },
    ]);
    setText('');
  };

  if (!rows) return null;
  // The screen atlas's editing scene: the first thing on the list, once there is a list
  if (shownEditing && rows.open[0]) {
    setShownEditing(false);
    openEditor(rows.open[0]);
  }
  const any = rows.open.length + rows.ticked.length > 0;
  // A phone's list grows from the bottom (see below)
  const anchored = compact;
  const latestAdded = (items ?? []).reduce((latest, item) => (item.createdAt > latest ? item.createdAt : latest), '');
  // What was ticked off, folded into one line: right before the list while it is short, pinned at the top once it has
  // scrolled out of view (a phone)
  const tickedLine = (
    <View style={styles.tickedBar}>
      <View style={styles.tickedBarRow}>
        <Text variant="label">
          {t('groceries.tickedOff', { count: rows.ticked.length })}
          {/* Folded away only on a phone, where the list grows from the bottom */}
          {anchored ? ' · ' : null}
          {anchored ? (
            <TextLink
              label={tickedOpen ? t('groceries.hideTicked') : t('groceries.showTicked')}
              onPress={() => setTickedOpen((open) => !open)}
            />
          ) : null}
        </Text>
        <Text variant="label">
          <TextLink label={t('groceries.removeTicked')} onPress={() => remove(rows.ticked)} />
        </Text>
      </View>
      <Divider tight />
    </View>
  );
  const menu = (
    <Menu
      label={t('detail.more')}
      closeLabel={t('common.close')}
      actions={[
        {
          label: t('groceries.removeAll'),
          icon: TrashIcon,
          destructive: true,
          onPress: async () => {
            const sure = await confirmDestructive({
              title: t('groceries.removeAllTitle'),
              message: t('groceries.removeAllText'),
              actionLabel: t('groceries.removeAll'),
              cancelLabel: t('common.cancel'),
            });
            if (sure) remove([...rows.open, ...rows.ticked]);
          },
        },
      ]}
    />
  );

  return (
    <>
      {anchored && pinned && rows.ticked.length ? (
        // Once the line has scrolled out of view at the top, a copy of it stays there while the list scrolls under it
        <View style={styles.pinned}>{tickedLine}</View>
      ) : null}
      <Screen
        anchor={anchored && any ? 'end' : undefined}
        // The page follows its end when something is added, or the panel for adding comes, goes or grows
        endKey={`${latestAdded}|${composing ? composerHeight : 0}`}
        // On iOS and Android the end of the list rides up with the keyboard to sit right above the panel on it
        liftWithKeyboard={anchored}
        docked={composing ? composerHeight : 0}
        // In a browser (which shrinks the page for a keyboard) the end of the list sits right above the panel, or where
        // it was if that is higher already, so it only moves when it has to; and only once the panel's height is known
        contentContainerStyle={
          anchored && composing && composerHeight && Platform.OS === 'web'
            ? { paddingBottom: Math.max(floatingLayout.room('action'), composerHeight + spacing.l) }
            : undefined
        }
        floating="action"
        action={!composing ? { label: t('groceries.add'), onPress: () => setComposing({ editing: null }) } : undefined}
      >
        <Stack.Screen
          options={{
            // Beside the title where it is in the content; in the navigation bar on a phone
            headerRight: any && compact ? () => <HeaderActions>{menu}</HeaderActions> : undefined,
          }}
        />
        <PageHeader title={t('groceries.title')} trailing={any ? menu : undefined} />
        {any && anchored ? (
          // On a phone the list grows from the bottom, where the thumb is: the last added at the end, right above the
          // add button (or the panel for adding), and what was ticked off unfolds under the line at the top
          <>
            <View style={styles.grow} />
            <View onLayout={(event) => setTickedTop(event.nativeEvent.layout.y)}>
              <Presence items={rows.ticked.length ? [{ key: 'ticked', node: tickedLine }] : []} />
              {/* Right under its line, as on a wide screen */}
              <Presence items={tickedOpen ? rows.ticked.map(item) : []} />
            </View>
            <PinWhenPassed top={tickedTop} onPinned={setPinned} />
            <ScrollToWhen active={tickedOpen} y={tickedTop} />
            {rows.open.length ? (
              <View>
                {hasTouch && editHint ? (
                  <Text variant="hint" style={styles.editHintAbove}>
                    {t('groceries.editHint')}
                  </Text>
                ) : null}
                <Presence items={newestLast(rows.open).map(item)} />
              </View>
            ) : (
              <Text variant="hint">{t('groceries.allTicked')}</Text>
            )}
          </>
        ) : any ? (
          <Appear replay={visit} style={styles.sections}>
            {rows.open.length ? (
              <View>
                <Presence items={rows.open.map(item)} />
                {hasTouch && editHint ? (
                  <Text variant="hint" style={styles.editHint}>
                    {t('groceries.editHint')}
                  </Text>
                ) : null}
              </View>
            ) : (
              <Text variant="hint">{t('groceries.allTicked')}</Text>
            )}
            {rows.ticked.length ? (
              <View>
                {tickedLine}
                <Presence items={rows.ticked.map(item)} />
              </View>
            ) : null}
          </Appear>
        ) : (
          <Card>
            <EmptyState icon={BasketIcon} title={t('groceries.emptyTitle')} text={t('groceries.emptyText')} />
          </Card>
        )}
      </Screen>
      {composing ? (
        <Composer
          // A new panel for each thing edited, so it comes up again
          key={composing.editing ?? 'add'}
          title={editing ? t('groceries.editTitle') : t('groceries.addTitle')}
          doneLabel={t('groceries.done')}
          value={text}
          onChangeText={setText}
          onSubmit={submit}
          onClose={close}
          placeholder={t('groceries.placeholder')}
          submitLabel={editing ? t('groceries.save') : t('groceries.submit')}
          suggestions={suggestions.map((entry, index) => ({
            key: String(index),
            // A chip names the thing on its own, so it starts with a capital however it was typed
            label: shownIngredientName(entry.name, false),
            icon: entry.onList ? CheckIcon : entry.source === 'history' ? ClockIcon : PlusIcon,
            detail: entry.source === 'history' && entry.amount !== null ? groceryQuantity(entry, language) : undefined,
            match: entry.match,
            // Things added before stay suggestions until they are held, which forgets them
            onLongPress: entry.source === 'history' ? () => forget(entry.name) : undefined,
          }))}
          chosenSuggestions={suggestions.flatMap((entry, index) => (entry.onList ? [String(index)] : []))}
          onSuggestion={pick}
          onHeight={setComposerHeight}
          editing={
            editing
              ? {
                  removeLabel: t('groceries.removeItem'),
                  onRemove: () => {
                    remove([editing]);
                    close();
                  },
                }
              : null
          }
        />
      ) : null}
    </>
  );
}

/** Brings the page's top into view once `active` turns on (the ticked items unfolding under the line at the top). */
// Unfolding what was ticked off scrolls up to its line, so the rows under it are in view
function ScrollToWhen({ active, y }: { active: boolean; y: number }) {
  const scroll = usePageScroll();
  useEffect(() => {
    if (active && scroll && scroll.offset() > y) scroll.scrollTo(y);
    // Only when it unfolds, not when the line moves
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, scroll]);
  return null;
}

// Whether the page has scrolled past `top`, so the line that was there pins itself to the top of the page
function PinWhenPassed({ top, onPinned }: { top: number; onPinned: (pinned: boolean) => void }) {
  const scroll = usePageScroll();
  useEffect(() => {
    if (!scroll) return;
    const check = () => onPinned(scroll.offset() > top + 1);
    check();
    return scroll.subscribe(check);
  }, [scroll, top, onPinned]);
  return null;
}

// Kept on the device once someone has edited an item, so the hint about how goes for good
const editHintKey = 'groceries.editHintSeen';

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {
    // Without storage the hint comes back next time
  }
}

const styles = StyleSheet.create({
  editHint: { paddingTop: spacing.s },
  editHintAbove: { paddingBottom: spacing.s },
  grow: { flexGrow: 1 },
  tickedBar: { paddingTop: spacing.s, gap: spacing.s },
  pinned: { position: 'absolute', top: 0, left: 0, right: 0, zIndex: 1, paddingHorizontal: pagePadding, backgroundColor: colors.background },
  tickedBarRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: labelGap },
  sections: { gap: spacing.xl },
});
