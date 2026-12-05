import { Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { IconButton } from './IconButton';
import { MagnifierIcon, XIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { insetFocusRing } from './focusRing';
import { fillStyle } from './surface';
import { Text } from './Text';
import { TextField } from './TextField';

export type SideNavItem = { key: string; label: string };
/** `keywords` are found by the search without showing (what is on the page it leads to). */
export type SideNavGroup = { key: string; label: string; items: SideNavItem[]; keywords?: string };

type Props = {
  groups: SideNavGroup[];
  /** Key of the chosen group or item; null for everything. */
  selected: string | null;
  onSelect: (key: string | null) => void;
  /** A first row that shows everything (selects null). Without it there is none. */
  allLabel?: string;
  query: string;
  onQuery: (query: string) => void;
  searchLabel: string;
  clearLabel: string;
  /** Under the search when nothing matches. */
  emptyText: string;
  /** The groups are the entries themselves (no items under them): plain rows, not headings. */
  flat?: boolean;
};

/** Whether `text` has every word of the query, anywhere and without case. */
export function matchesQuery(text: string, query: string): boolean {
  const lower = text.toLowerCase();
  return query
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => lower.includes(word));
}

/** A group with only what the query finds in it: all of it when its own name matches. Null when nothing does. */
export function filterGroup(group: SideNavGroup, query: string): SideNavGroup | null {
  if (!query.trim() || matchesQuery(`${group.label} ${group.keywords ?? ''}`, query)) return group;
  const items = group.items.filter((item) => matchesQuery(item.label, query));
  return items.length ? { ...group, items } : null;
}

/**
 * An index of a long page, for the developer tools (the component catalog, the screen atlas): a search field, then
 * every group with its items under it. Choosing a row shows only that part; "All" shows everything again.
 */
export function SideNav({ groups, selected, onSelect, allLabel, query, onQuery, searchLabel, clearLabel, emptyText, flat }: Props) {
  const shown = groups.map((group) => filterGroup(group, query)).filter((group): group is SideNavGroup => !!group);

  const row = (key: string | null, label: string, level: 'all' | 'group' | 'flat' | 'item') => {
    const isSelected = selected === key;
    return (
      <Pressable
        key={key ?? 'all'}
        {...instantPress}
        {...insetFocusRing}
        accessibilityRole="button"
        aria-pressed={isSelected}
        onPress={() => onSelect(key)}
        style={(state) => [styles.row, level === 'item' ? styles.item : null, isSelected ? styles.selected : fillStyle(interaction(state))]}
      >
        <Text variant={level === 'item' || level === 'flat' ? 'hint' : 'label'} color={(level === 'item' || level === 'flat') && isSelected ? colors.text : undefined} numberOfLines={1}>
          {label}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.nav}>
      <TextField
        accessibilityLabel={searchLabel}
        placeholder={searchLabel}
        icon={MagnifierIcon}
        value={query}
        onChangeText={onQuery}
        trailing={query ? <IconButton size="small" tone="muted" icon={XIcon} label={clearLabel} onPress={() => onQuery('')} /> : undefined}
      />
      {shown.length ? (
        <View>
          {query.trim() || !allLabel ? null : row(null, allLabel, 'all')}
          {shown.map((group) => (
            <View key={group.key}>
              {row(group.key, group.label, flat ? 'flat' : 'group')}
              {group.items.map((item) => row(item.key, item.label, 'item'))}
            </View>
          ))}
        </View>
      ) : (
        <Text variant="hint">{emptyText}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  nav: { gap: spacing.m },
  row: { minHeight: 32, justifyContent: 'center', paddingHorizontal: spacing.m, borderRadius: radius.small },
  item: { paddingLeft: spacing.m + spacing.l, minHeight: 28 },
  selected: { backgroundColor: colors.pressedFill },
});
