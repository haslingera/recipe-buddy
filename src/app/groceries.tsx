import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Appear,
  Card,
  CheckRow,
  Composer,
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
  useScreenVisit,
} from '@/components/ui';
import { hoverGroup, useHasTouch } from '@/components/ui/interaction';
import { BasketIcon, ClockIcon, PencilSimpleIcon, PlusIcon, TrashIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { confirmDestructive } from '@/lib/confirm';
import { grocerySuggestions, type GroceryRow } from '@/lib/groceries';
import { groceryDictionary } from '@/lib/groceryDictionary';
import { formatIngredientLine, groceryQuantity, parseIngredientLine } from '@/lib/ingredient';
import { forget, useBoughtBefore, useGroceries } from '@/lib/useGroceries';
import { useStayAwake } from '@/lib/useStayAwake';
import { labelGap, spacing } from '@/theme';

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

  // Rows added in the last moments light up as they come (by this device or, through sync, by someone else)
  const [openedAt] = useState(() => new Date().toISOString());
  const isNew = (row: GroceryRow) => !row.ticked && row.items.some((item) => item.createdAt > openedAt);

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
        label={row.name}
        checked={row.ticked}
        // Ticking is what a row is for while shopping: it moves to the other section at once
        onChange={(checked) => tick(row, checked)}
        onLongPress={() => startEditing(row)}
        flash={isNew(row)}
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
  const dictionary = useMemo(() => groceryDictionary.map((entry) => entry[language]), [language]);
  const suggestions = useMemo(
    () => grocerySuggestions(history, dictionary, typed.amount === null ? text : typed.name, items ?? []),
    [history, dictionary, text, typed.amount, typed.name, items],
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
      <Screen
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
        {any ? (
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
              <View style={styles.ticked}>
                <View style={styles.tickedHeader}>
                  <Text variant="label">{t('groceries.tickedOff', { count: rows.ticked.length })}</Text>
                  <Text variant="label">
                    <TextLink label={t('groceries.removeTicked')} onPress={() => remove(rows.ticked)} />
                  </Text>
                </View>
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
            label: entry.name,
            icon: entry.source === 'history' ? ClockIcon : PlusIcon,
            detail: entry.source === 'history' && entry.amount !== null ? groceryQuantity(entry, language) : undefined,
            match: entry.match,
            // Things added before stay suggestions until they are held, which forgets them
            onLongPress: entry.source === 'history' ? () => forget(entry.name) : undefined,
          }))}
          onSuggestion={pick}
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
  sections: { gap: spacing.xl },
  ticked: { gap: spacing.xs },
  tickedHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: labelGap,
    paddingBottom: spacing.xs,
  },
});
