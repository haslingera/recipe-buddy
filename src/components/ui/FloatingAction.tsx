import { Pressable, StyleSheet } from 'react-native';

import { colors, floating, fonts, radius, shadow, spacing } from '@/theme';

import { useFloatingLayout, useRegisterFloatingAction } from './floating';
import { withTap } from './haptics';
import { PlusIcon, type Icon } from './icons';
import { instantPress, interaction } from './interaction';
import { Text } from './Text';

type Props = {
  /** What it adds, e.g. "Add recipe". */
  label: string;
  onPress: () => void;
  icon?: Icon;
  /** Where it sits. A page hands it to the tab bar, which draws it beside itself; the catalog shows it in place. */
  placement?: 'floating' | 'inline';
  /** The phone's look (a round button with only the icon) wherever it is shown, as in the catalog. */
  compact?: boolean;
};

/**
 * A page's add action, in the tab bar's row: a solid accent button right beside the bar, as tall as it is. On a phone
 * it is a circle with a plus (its label is the accessible name), from 640px a pill with the plus and what it adds
 * ("Add recipe", "Add cookbook"). It is in the same place on every page that has one, so the thumb learns it, and
 * stays put while the page scrolls. Put it anywhere in the page's view: it hands itself to the `TabBar` while the page
 * is in front, and steps aside with it (keyboard, a docked `Composer`). The page's scroll view leaves room for the bar
 * only (`useFloatingLayout().room()`; `Screen floating` does).
 */
export function FloatingAction({ label, onPress, icon = PlusIcon, placement = 'floating', compact }: Props) {
  if (placement === 'floating') return <Handover label={label} onPress={onPress} icon={icon} />;
  return <FloatingActionButton label={label} onPress={onPress} icon={icon} compact={compact} />;
}

function Handover({ label, onPress, icon }: { label: string; onPress: () => void; icon: Icon }) {
  useRegisterFloatingAction({ label, onPress, icon });
  return null;
}

/** The button itself, as the tab bar draws it. */
export function FloatingActionButton({ label, onPress, icon: IconComponent = PlusIcon, compact: forceCompact }: Omit<Props, 'placement'>) {
  const layout = useFloatingLayout();
  const compact = forceCompact ?? layout.compact;
  return (
    <Pressable
      {...instantPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={withTap(onPress)}
      style={(state) => {
        const current = interaction(state);
        return [
          styles.button,
          compact ? styles.round : styles.pill,
          { height: compact ? floating.barHeight : floating.barHeightWide },
          current && { backgroundColor: current === 'pressed' ? colors.accentPressed : colors.accentHover },
        ];
      }}
    >
      <IconComponent size={compact ? 26 : 22} color={colors.onAccent} />
      {compact ? null : (
        <Text style={styles.label} color={colors.onAccent}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.s,
    borderRadius: radius.pill,
    backgroundColor: colors.accent,
    ...shadow.floatingAction,
  },
  round: { width: floating.barHeight },
  pill: { paddingHorizontal: spacing.l },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 22 },
});
