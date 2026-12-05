import { Pressable, StyleSheet, View } from 'react-native';

import { colors, floating, fonts, radius, shadow, spacing } from '@/theme';

import { FloatingActionButton } from './FloatingAction';
import { useFloatingLayout, useFloatingAside, useFloatingActionSpec } from './floating';
import { haptics } from './haptics';
import type { Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { fillStyle } from './surface';
import { Text } from './Text';

export type Tab = {
  key: string;
  label: string;
  icon: Icon;
  /** A small count on the icon, e.g. what is left on the grocery list. Nothing is shown for 0. */
  badge?: number;
};

type Props = {
  tabs: Tab[];
  /** The tab whose page is shown, or null when none is. */
  selected: string | null;
  /** Pressing a tab, also the one already selected (its page then goes back to its start). */
  onSelect: (key: string) => void;
  /** Where it sits. The app floats it at the bottom of the window; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
  /** The phone's look (icon above its label) wherever it is shown, as in the catalog. */
  compact?: boolean;
};

const icon = 23;
const badgeSize = 18;

/**
 * The app's tab bar: a rounded bar floating over the bottom of the page, the page scrolling on behind it. On a phone it
 * spans the window (less the page's add button, a circle beside it) `floating.side` in from its edges, each tab an icon above its label; from 640px it is only as wide
 * as its tabs, each a label beside its icon, and sits in the middle of the window, with the page's add button beside it. The selected tab sits in a beige pill,
 * a step darker than a hovered one.
 * It steps aside while the on-screen keyboard is up, or a `Composer` is docked at the bottom.
 */
export function TabBar({ tabs, selected, onSelect, placement = 'floating', compact: forceCompact }: Props) {
  const layout = useFloatingLayout();
  const aside = useFloatingAside();
  const action = useFloatingActionSpec();
  const compact = forceCompact ?? layout.compact;
  const placed = placement === 'floating';
  if (placed && aside) return null;

  const bar = (
    <View
      accessibilityRole="tablist"
      style={[
        styles.bar,
        { height: compact ? floating.barHeight : floating.barHeightWide },
        compact ? styles.barCompact : styles.barWide,
        // With the add button beside it, a phone's bar takes the room it leaves
        placed && compact && styles.grow,
        !placed && compact && styles.inlineCompact,
      ]}
    >
      {tabs.map((tab) => {
        const on = tab.key === selected;
        const TabIcon = tab.icon;
        const color = on ? colors.accent : colors.muted;
        return (
          <Pressable
            {...instantPress}
            key={tab.key}
            accessibilityRole="tab"
            accessibilityLabel={tab.badge ? `${tab.label}, ${tab.badge}` : tab.label}
            accessibilityState={{ selected: on }}
            onPress={() => {
              haptics.select();
              onSelect(tab.key);
            }}
            style={(state) => {
              const current = interaction(state);
              return [
                styles.tab,
                compact ? styles.tabCompact : styles.tabWide,
                // The selected tab's pill is a step darker than a hover, so hovering another tab never looks like
                // choosing it; hovering or pressing the pill darkens it one step more
                current && !on && fillStyle(current),
                on && { backgroundColor: current ? colors.track : colors.pressedFill },
              ];
            }}
          >
            <View>
              <TabIcon size={icon} color={color} />
              {tab.badge ? (
                <View style={styles.badge}>
                  <Text style={styles.badgeText} color={colors.text}>
                    {tab.badge > 99 ? '99+' : String(tab.badge)}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text style={compact ? styles.labelCompact : styles.labelWide} color={color} numberOfLines={1}>
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
  if (!placed) return bar;
  // The bar and the page's add button are one row, centered in the window
  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom: layout.bottom, left: layout.left, right: layout.right }]}>
      {bar}
      {action ? <FloatingActionButton label={action.label} onPress={action.onPress} icon={action.icon} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.floatingBar,
  },
  barCompact: { paddingHorizontal: 6 },
  barWide: { paddingHorizontal: 6, gap: 2 },
  grow: { flex: 1 },
  dock: { position: 'absolute', flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: floating.gap },
  inlineCompact: { alignSelf: 'stretch' },
  tab: { alignItems: 'center', justifyContent: 'center', borderRadius: radius.pill },
  tabCompact: { flex: 1, height: 50, gap: 1 },
  tabWide: { flexDirection: 'row', height: 44, gap: spacing.s, paddingHorizontal: spacing.l },
  labelCompact: { fontFamily: fonts.bodySemiBold, fontSize: 11, lineHeight: 14 },
  labelWide: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 19 },
  badge: {
    position: 'absolute',
    top: -5,
    start: icon - 8,
    minWidth: badgeSize,
    height: badgeSize,
    borderRadius: badgeSize / 2,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.mustard,
    // A ring in the bar's color keeps it apart from the icon under it
    borderWidth: 2,
    borderColor: colors.surface,
  },
  badgeText: { fontFamily: fonts.bodySemiBold, fontSize: 11, lineHeight: 13 },
});
