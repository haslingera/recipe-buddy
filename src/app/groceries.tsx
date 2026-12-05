import { Stack, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Appear,
  Card,
  CheckRow,
  Composer,
  EmptyState,
  HeaderActions,
  Menu,
  PageHeader,
  Presence,
  Screen,
  Text,
  TextLink,
  useCompact,
  useScreenVisit,
} from '@/components/ui';
import { BasketIcon, PlusIcon, TrashIcon } from '@/components/ui/icons';
import { useLanguage } from '@/i18n';
import { atlasScene } from '@/lib/atlas/frame';
import { useCollections } from '@/lib/collections';
import { confirmDestructive } from '@/lib/confirm';
import { boughtBeforeFor, type GroceryRow } from '@/lib/groceries';
import { groceryQuantity, parseIngredientLine } from '@/lib/ingredient';
import { useBoughtBefore, useGroceries } from '@/lib/useGroceries';
import { useStayAwake } from '@/lib/useStayAwake';
import { labelGap, motion, spacing } from '@/theme';

/**
 * The grocery list: what is still to buy, then what is ticked off. Ticking moves a row down a moment after its check is
 * drawn; "Remove" takes the ticked ones off for good. The floating "Add item" opens a field on the keyboard that takes
 * one line after another ("500 g flour"), with things bought before to tap. The screen stays on while it is open.
 */
export default function GroceriesScreen() {
  const compact = useCompact();
  const { t, language } = useLanguage();
  const visit = useScreenVisit();
  const { collections } = useCollections();
  const { items, rows, add, tick, remove } = useGroceries();
  const history = useBoughtBefore();
  // The screen atlas can open it typing (see src/lib/atlas/frame.web.ts). It stays open there, as only one of its
  // frames can have the focus
  const [shownTyping] = useState(() => atlasScene('typing'));
  const [composing, setComposing] = useState(shownTyping);
  const [text, setText] = useState('');

  // Kept on while shopping: only while this page is the one in front
  const [focused, setFocused] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  useStayAwake(focused);

  // A row ticked here shows its tick first and moves to the other section a moment later, once the check is drawn
  const [moving, setMoving] = useState<Record<string, boolean>>({});
  const timers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => clearTimeout(timer));
  }, []);
  const toggle = (row: GroceryRow, ticked: boolean) => {
    setMoving((current) => ({ ...current, [row.key]: ticked }));
    const timer = setTimeout(
      async () => {
        timers.current.delete(row.key);
        await tick(row, ticked);
        setMoving(({ [row.key]: _, ...rest }) => rest);
      },
      motion.base + motion.toast / 10,
    );
    timers.current.set(row.key, timer);
  };

  const nameOf = (row: GroceryRow, userId: string) =>
    collections?.find((collection) => collection.id === row.items[0].collectionId)?.names?.[userId] ?? null;
  const hintOf = (row: GroceryRow) => {
    const people = row.addedBy.map((userId) => nameOf(row, userId)).filter((name) => name !== null);
    return [...row.recipes, ...people.map((name) => t('groceries.addedBy', { name }))].join(' · ') || null;
  };
  const item = (row: GroceryRow) => ({
    key: row.key,
    node: (
      <CheckRow
        value={groceryQuantity(row, language) || undefined}
        label={row.name}
        hint={hintOf(row)}
        checked={moving[row.key] ?? row.ticked}
        onChange={(checked) => toggle(row, checked)}
      />
    ),
  });

  // What is typed: its name part decides the suggestions, its amount goes along with a suggestion tapped
  const typed = parseIngredientLine(text);
  const suggestions = useMemo(
    () => boughtBeforeFor(history, typed.amount === null ? text : typed.name, items ?? []),
    [history, text, typed.amount, typed.name, items],
  );
  const submit = () => {
    if (!typed.name) {
      // Return on an empty field: done
      if (!text.trim()) setComposing(false);
      return;
    }
    add([
      {
        name: typed.name,
        amount: typed.amount,
        unit: typed.unit,
        recipeId: null,
        recipeTitle: null,
      },
    ]);
    setText('');
  };
  const pick = (index: string) => {
    const entry = suggestions[Number(index)];
    if (!entry) return;
    add([
      {
        name: entry.name,
        amount: typed.amount,
        // "2" and then milk: in the unit it was bought in before
        unit: typed.amount === null ? '' : typed.unit || entry.unit,
        recipeId: null,
        recipeTitle: null,
      },
    ]);
    setText('');
  };

  if (!rows) return null;
  const any = rows.open.length + rows.ticked.length > 0;
  const startAdding = () => setComposing(true);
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
      <Screen floating="action" action={!composing ? { label: t('groceries.add'), onPress: startAdding } : undefined}>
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
          <Appear replay={visit}>
            <Card>
              <EmptyState
                icon={BasketIcon}
                title={t('groceries.emptyTitle')}
                text={t('groceries.emptyText')}
                action={{
                  label: t('groceries.add'),
                  icon: PlusIcon,
                  onPress: startAdding,
                }}
                quietAction
              />
            </Card>
          </Appear>
        )}
      </Screen>
      {composing ? (
        <Composer
          value={text}
          onChangeText={setText}
          onSubmit={submit}
          onClose={() => {
            if (shownTyping) return;
            setComposing(false);
            setText('');
          }}
          placeholder={t('groceries.placeholder')}
          submitLabel={t('groceries.submit')}
          suggestions={suggestions.map((entry, index) => ({
            key: String(index),
            label: entry.name,
          }))}
          suggestionsLabel={t('groceries.boughtBefore')}
          onSuggestion={pick}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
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
