import { Children, isValidElement, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { colors, disabledOpacity, fonts, radius, spacing } from '@/theme';

import { Avatar } from './Avatar';
import { FittingRoom, Fold, FoldArrow } from './Fold';
import { Keycap } from './Keycap';
import { insetFocusRing } from './focusRing';
import { CaretRightIcon, type Icon } from './icons';
import { fillStyle, SurfaceContext, useFills } from './surface';
import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';
import { Radio } from './Radio';
import { Text } from './Text';
import { SwitchTrack } from './Toggle';

type GroupProps = {
  children: ReactNode;
  /** Set to "radiogroup" when the rows are a single choice. */
  accessibilityRole?: 'radiogroup';
  /** As tall as the room it is given, for one beside a taller one. */
  fill?: boolean;
};

/** A framed block of ListRows with dividers between them. */
export function ListGroup({ children, accessibilityRole, fill }: GroupProps) {
  return (
    <View accessibilityRole={accessibilityRole} style={[styles.group, fill && styles.fill]}>
      {/* Its rows take the card's lighter fills */}
      <SurfaceContext.Provider value="card">
        {Children.toArray(children).map((child, index) => (
          // By the row's own key, so one that comes in between leaves the others as they are
          <View key={isValidElement(child) ? child.key : index} style={index > 0 && styles.divider}>
            {child}
          </View>
        ))}
      </SurfaceContext.Provider>
    </View>
  );
}

type RowProps = {
  title: string;
  /**
   * What the title names, in bold right after it ("Protein: **tofu**"), or muted while it is `missing` ("Carbs: still
   * missing"). One text, so a long one wraps. For a `readOnly` row.
   */
  value?: { text: string; missing?: boolean };
  /** The row only says something (title, value, description): it is no button, not even a dimmed one. */
  readOnly?: boolean;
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
  /** chevron: opens something. radio: one choice of several, switch: something that is on or off (both use selected); the whole row turns it. */
  accessory?: 'chevron' | 'radio' | 'switch' | 'none';
  selected?: boolean;
  /** Short note on the right, e.g. "Coming soon". */
  badge?: string;
  disabled?: boolean;
  /**
   * A control at the row's end, in place of the accessory, e.g. iOS's own Paste button. A row with one usually has no
   * `onPress`: only the control takes presses.
   */
  trailing?: ReactNode;
  /** How many of what the row holds are chosen, in a blueberry pill before the arrow. Not shown for none. */
  count?: number;
  /** The description stays on one line, cut with …. */
  descriptionOneLine?: boolean;
  /**
   * A row that opens, with an arrow at its end: whether it is open now. What it holds (`children`) is uncovered under it
   * (`Fold`). While it is open a description that gets shorter leaves the row as tall as it was, so what it holds stays put. */
  expanded?: boolean;
  /** What the row opens onto, inside its box: chips to choose from. */
  children?: ReactNode;
  /** The keyboard shortcut that does what the row does, as a quiet keycap before the arrow, e.g. "⌘V". Only pass it where there is a real keyboard. */
  shortcut?: string;
};

export function ListRow({
  title,
  value,
  readOnly = false,
  description,
  icon: IconComponent,
  avatar,
  iconColor = 'accent',
  descriptionAlert,
  destructive,
  onPress,
  accessory = 'none',
  selected = false,
  badge,
  disabled,
  trailing,
  shortcut,
  count,
  descriptionOneLine,
  expanded,
  children,
}: RowProps) {
  const radio = accessory === 'radio';
  const toggles = accessory === 'switch';
  const fills = useFills();
  // A row whose control at the end takes the press isn't a button itself (nor a dimmed one): screen readers reach
  // its title and the control on their own
  const holder = trailing !== undefined && !onPress;

  const words = (
    <View style={styles.text}>
      <Text style={styles.title}>
        {title}
        {value ? (
          <Text style={[styles.title, !value.missing && styles.value]} color={value.missing ? colors.muted : undefined}>
            {value.text}
          </Text>
        ) : null}
      </Text>
      {description ? <Text variant="hint">{description}</Text> : null}
    </View>
  );
  if (readOnly) return <View style={styles.row}>{words}</View>;

  const row = (
    <Pressable
      {...insetFocusRing}
      {...instantPress}
      accessible={holder ? false : undefined}
      accessibilityRole={holder ? undefined : radio ? 'radio' : toggles ? 'switch' : 'button'}
      // aria-checked rather than accessibilityState: React Native Web ignores the latter. Pressable sets the disabled state itself.
      aria-checked={radio || toggles ? selected : undefined}
      aria-expanded={expanded}
      disabled={disabled || !onPress}
      focusable={holder ? false : undefined}
      onPress={withTap(onPress)}
      // Open, only its arrow answers the pointer: a fill over half of the open box would cut it in two
      style={(state) => [styles.row, !expanded && fillStyle(interaction(state), fills), disabled && styles.disabled]}
    >
      {(state) => (
        <>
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
            {description && expanded !== undefined ? (
              <KeptHeight keep={expanded}>
                <Text variant="hint" numberOfLines={descriptionOneLine ? 1 : undefined}>
                  {description}
                </Text>
              </KeptHeight>
            ) : description ? (
              <Text variant="hint" numberOfLines={descriptionOneLine ? 1 : undefined} color={descriptionAlert ? colors.danger : undefined}>
                {description}
              </Text>
            ) : null}
          </View>
          {badge ? <Text variant="label" color={colors.muted} style={styles.badge}>{badge}</Text> : null}
          {count ? (
            <View style={styles.count}>
              <Text color={colors.onAccent} style={styles.countLabel}>
                {count}
              </Text>
            </View>
          ) : null}
          {shortcut ? <Keycap label={shortcut} /> : null}
          {trailing ?? (
            <>
              {radio ? <Radio selected={selected} /> : null}
              {toggles ? <SwitchTrack value={selected} state={interaction(state) ?? undefined} /> : null}
              {accessory === 'chevron' && !disabled ? <CaretRightIcon size={22} color={colors.accent} /> : null}
              {expanded === undefined ? null : <FoldArrow open={expanded} active={Boolean(interaction(state))} />}
            </>
          )}
        </>
      )}
    </Pressable>
  );
  if (expanded === undefined) return row;
  return (
    <View>
      {row}
      <Fold open={expanded}>
        <View style={styles.opened}>{children}</View>
      </Fold>
    </View>
  );
}

/** While `keep`, never lower than it has been; let go, it glides to the height of what is in it. */
function KeptHeight({ keep, children }: { keep: boolean; children: ReactNode }) {
  const [now, setNow] = useState(0);
  const [tallest, setTallest] = useState(0);
  if (!keep && tallest) setTallest(0);
  return (
    <FittingRoom>
      <View style={keep && { minHeight: Math.max(now, tallest) }}>
        <View
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            if (keep) setTallest(Math.max(now, tallest, height));
            setNow(height);
          }}
        >
          {children}
        </View>
      </View>
    </FittingRoom>
  );
}

const styles = StyleSheet.create({
  fill: { flexGrow: 1 },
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
  value: { fontFamily: fonts.bodySemiBold },
  // Clear of the title's focus ring above it
  opened: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: spacing.l },
  count: { minWidth: 22, height: 22, paddingHorizontal: 6, borderRadius: radius.pill, backgroundColor: colors.green, alignItems: 'center', justifyContent: 'center' },
  countLabel: { fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18 },
  badge: { fontSize: 13 },
  disabled: { opacity: disabledOpacity + 0.1 },
});

