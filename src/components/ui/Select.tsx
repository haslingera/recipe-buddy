import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, controlHeight, radius, spacing } from '@/theme';

import { insetFocusRing } from './focusRing';
import { withTap } from './haptics';
import { CaretDownIcon, CheckIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { menuCard, menuCardHeight } from './menuCard';
import { fillStyle } from './surface';
import { Text } from './Text';

export type SelectOption = { key: string; label: string };

type Props = {
  /** Accessible name, e.g. the label of the `Field` around it. */
  label: string;
  closeLabel: string;
  options: SelectOption[];
  selected: string;
  onSelect: (key: string) => void;
};

/**
 * A dropdown for one choice out of a few (where the choices are not worth a row of chips each): the field shows the
 * choice, pressing it opens the options in a list below it with the chosen one checked.
 */
export function Select({ label, closeLabel, options, selected, onSelect }: Props) {
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const { height } = useWindowDimensions();
  const [place, setPlace] = useState<{ left: number; minWidth: number; top?: number; bottom?: number } | null>(null);
  const current = options.find((option) => option.key === selected);

  function open() {
    trigger.current?.measureInWindow((x, y, w, h) => {
      // Below the field, or above it when the room below is short
      const below = height - (y + h) > Math.min(menuCardHeight(options.length) + 8, 320);
      // At least as wide as the field, wider where an option needs it
      const minWidth = Math.max(w, 160);
      setPlace(below ? { left: x, minWidth, top: y + h + 4 } : { left: x, minWidth, bottom: height - y + 4 });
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
        style={(state) => [styles.field, fillStyle(interaction(state))]}
      >
        <Text variant="body" numberOfLines={1} style={styles.value}>
          {current?.label}
        </Text>
        <CaretDownIcon size={18} color={colors.muted} />
      </Pressable>

      <Modal visible={place !== null} transparent animationType="fade" onRequestClose={() => setPlace(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={() => setPlace(null)} style={StyleSheet.absoluteFill} />
        {place ? (
          <View accessibilityRole="menu" style={[menuCard.card, place]}>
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
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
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
});
