import { useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, controlHeight, radius, spacing } from '@/theme';

import { insetFocusRing } from './focusRing';
import { withTap } from './haptics';
import { CaretDownIcon, CheckIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { menuCard, menuCardHeight } from './menuCard';
import { MenuPopup, type MenuPlace } from './MenuPopup';
import { controlMetrics, type ControlSize } from './size';
import { fillStyle } from './surface';
import { Text } from './Text';
import { shadow } from './shadow';

export type SelectOption = { key: string; label: string };

type Props = {
  /** Accessible name, e.g. the label of the `Field` around it. */
  label: string;
  closeLabel: string;
  options: SelectOption[];
  selected: string;
  onSelect: (key: string) => void;
  /**
   * small: a compact grey control as tall as a small button, sized to its value, for a dense list of settings beside
   * their names (the dev panel). Default is a field as wide as its room.
   */
  size?: ControlSize;
  /** Small only: the value differs from where it starts, so it stands out as a white pill on the grey. */
  changed?: boolean;
};

/** Between the field and its list, and between the list and the window's edge. */
const gap = 4;
const edge = 8;

/**
 * A dropdown for one choice out of a few (where the choices are not worth a row of chips each): the field shows the
 * choice, pressing it opens the options in a list below it with the chosen one checked.
 */
export function Select({ label, closeLabel, options, selected, onSelect, size = 'default', changed = false }: Props) {
  const small = size === 'small';
  const metrics = controlMetrics(size);
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const { height, width } = useWindowDimensions();
  const [place, setPlace] = useState<MenuPlace | null>(null);
  // The most the options may take of the window; more of them scroll
  const [room, setRoom] = useState(0);
  const current = options.find((option) => option.key === selected);

  function open() {
    trigger.current?.measureInWindow((x, y, w, h) => {
      // Below the field, or above it when they don't fit below and there is more room above
      const roomBelow = height - (y + h) - gap - edge;
      const roomAbove = y - gap - edge;
      const below = roomBelow >= menuCardHeight(options.length) || roomBelow >= roomAbove;
      setRoom((below ? roomBelow : roomAbove) - menuCardHeight(0));
      // At least as wide as the field, wider where an option needs it: so it grows from the field's edge towards the
      // side with more room
      const side = width - x >= x + w ? { left: x } : { right: width - (x + w) };
      setPlace({ ...side, minWidth: Math.max(w, 160), ...(below ? { top: y + h + gap } : { bottom: height - y + gap }) });
    });
  }

  return (
    <>
      <Pressable
        ref={trigger}
        {...instantPress}
        {...insetFocusRing}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${current?.label ?? ''}`}
        aria-haspopup="listbox"
        onPress={open}
        hitSlop={metrics.hitSlop}
        style={(state) =>
          small ? [styles.smallField, { height: metrics.height }, interaction(state) && styles.smallActive] : [styles.field, fillStyle(interaction(state))]
        }
      >
        {small ? (
          <View style={[styles.smallValue, changed && styles.changed]}>
            <Text variant={changed ? 'label' : 'hint'} numberOfLines={1}>
              {current?.label}
            </Text>
          </View>
        ) : (
          <Text variant="body" numberOfLines={1} style={styles.value}>
            {current?.label}
          </Text>
        )}
        <CaretDownIcon size={small ? 14 : 18} color={colors.muted} />
      </Pressable>

      <MenuPopup place={place} onClose={() => setPlace(null)} closeLabel={closeLabel}>
        <ScrollView style={[styles.options, { maxHeight: room }]} bounces={false}>
          {options.map((option) => (
            <Pressable
              key={option.key}
              {...insetFocusRing}
              {...instantPress}
              accessibilityRole="menuitem"
              aria-checked={option.key === selected}
              onPress={withTap(() => {
                setPlace(null);
                onSelect(option.key);
              })}
              style={(state) => [menuCard.row, fillStyle(interaction(state))]}
            >
              <Text variant="body" numberOfLines={1} style={styles.value}>
                {option.label}
              </Text>
              {/* The chosen one is ticked in blueberry, the colour of what is selected. The check fills less of its box than
                  the menu's icons do theirs, so it takes the full 24 to look as large as they do at 16 */}
              {option.key === selected ? <CheckIcon size={24} color={colors.green} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      </MenuPopup>
    </>
  );
}

const styles = StyleSheet.create({
  options: { flexGrow: 0 },
  field: {
    minHeight: controlHeight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.s,
    paddingHorizontal: spacing.m,
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.borderStrong,
    backgroundColor: colors.surface,
  },
  value: { flex: 1 },
  smallField: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: spacing.xs,
    padding: 3,
    paddingRight: spacing.s,
    borderRadius: radius.small,
    backgroundColor: colors.frame,
  },
  // Hover and pressed are darker grey, never a color
  smallActive: { backgroundColor: colors.borderStrong },
  smallValue: { height: '100%', justifyContent: 'center', paddingHorizontal: spacing.s, borderRadius: radius.small - 3 },
  changed: { backgroundColor: colors.surface, ...shadow.thumb },
});
