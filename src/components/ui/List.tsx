import { Children, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, disabledOpacity, radius, spacing } from '@/theme';

import { Avatar } from './Avatar';
import { insetFocusRing } from './focusRing';
import { CaretRightIcon, type Icon } from './icons';
import { fillStyle, SurfaceContext, useFills } from './surface';
import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';
import { Radio } from './Radio';
import { Text } from './Text';

type GroupProps = {
  children: ReactNode;
  /** Set to "radiogroup" when the rows are a single choice. */
  accessibilityRole?: 'radiogroup';
};

/** A framed block of ListRows with dividers between them. */
export function ListGroup({ children, accessibilityRole }: GroupProps) {
  return (
    <View accessibilityRole={accessibilityRole} style={styles.group}>
      {/* Its rows take the card's lighter fills */}
      <SurfaceContext.Provider value="card">
        {Children.toArray(children).map((child, index) => (
          <View key={index} style={index > 0 && styles.divider}>
            {child}
          </View>
        ))}
      </SurfaceContext.Provider>
    </View>
  );
}

type RowProps = {
  title: string;
  description?: string;
  icon?: Icon;
  /** A person's name: their avatar takes the icon's place (people in a shared collection). */
  avatar?: string;
  /** The icon's color: accent (default), or green for something that is fine, like a synced account. */
  iconColor?: 'accent' | 'green';
  /** The description in the accent color, for a problem the row reports. */
  descriptionAlert?: boolean;
  /** A row that removes something for good, like deleting the account: its title is in the accent color. */
  destructive?: boolean;
  onPress?: () => void;
  /** chevron: opens something. radio: one choice of several (use with selected). */
  accessory?: 'chevron' | 'radio' | 'none';
  selected?: boolean;
  /** Short note on the right, e.g. "Coming soon". */
  badge?: string;
  disabled?: boolean;
};

export function ListRow({ title, description, icon: IconComponent, avatar, iconColor = 'accent', descriptionAlert, destructive, onPress, accessory = 'none', selected = false, badge, disabled }: RowProps) {
  const radio = accessory === 'radio';
  const fills = useFills();

  return (
    <Pressable
      {...insetFocusRing}
      {...instantPress}
      accessibilityRole={radio ? 'radio' : 'button'}
      // aria-checked rather than accessibilityState: React Native Web ignores the latter. Pressable sets the disabled state itself.
      aria-checked={radio ? selected : undefined}
      disabled={disabled || !onPress}
      onPress={withTap(onPress)}
      style={(state) => [styles.row, fillStyle(interaction(state), fills), disabled && styles.disabled]}
    >
      {avatar !== undefined ? (
        <Avatar name={avatar} />
      ) : IconComponent ? (
        <View style={styles.icon}>
          <IconComponent size={22} color={iconColor === 'green' ? colors.green : colors.accent} />
        </View>
      ) : null}
      <View style={styles.text}>
        <Text style={styles.title} color={destructive ? colors.danger : undefined}>
          {title}
        </Text>
        {description ? (
          <Text variant="hint" color={descriptionAlert ? colors.danger : undefined}>
            {description}
          </Text>
        ) : null}
      </View>
      {badge ? <Text variant="label" color={colors.muted} style={styles.badge}>{badge}</Text> : null}
      {radio ? <Radio selected={selected} /> : null}
      {accessory === 'chevron' && !disabled ? <CaretRightIcon size={22} color={colors.accent} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  group: {
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    overflow: 'hidden',
  },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    minHeight: 60,
    paddingHorizontal: 18,
    paddingVertical: spacing.m,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { flex: 1, gap: 2 },
  title: { fontSize: 17, lineHeight: 22 },
  badge: { fontSize: 13 },
  disabled: { opacity: disabledOpacity + 0.1 },
});

