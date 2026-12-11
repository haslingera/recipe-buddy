import { createContext, useContext, useEffect, useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius, shadow, spacing } from '@/theme';

import { insetFocusRing } from './focusRing';
import { IconButton } from './IconButton';
import { DotsThreeIcon, type Icon } from './icons';
import { fillStyle } from './surface';
import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';
import type { ControlSize } from './size';
import { Text } from './Text';
import { useWindowWidth } from './useCompact';

export type MenuAction = {
  label: string;
  icon?: Icon;
  onPress: () => void;
  destructive?: boolean;
};

type Props = {
  /** Accessible name of the trigger button, e.g. "More actions". */
  label: string;
  closeLabel: string;
  actions: MenuAction[];
  /** small: at the end of a list row, as tall as the row's other small controls. */
  size?: ControlSize;
  /** muted: quieter, for a menu on every row of a list. */
  tone?: 'default' | 'muted';
};

/**
 * Told whether a menu inside is open, so the row it belongs to (`MediaRow`) keeps its hover while it is, and it is
 * clear which row the menu is for.
 */
export const MenuOpenContext = createContext<((open: boolean) => void) | null>(null);

/** A "⋯" button that opens a small menu below itself. Works the same on iOS, Android and web. */
export function Menu({ label, closeLabel, actions, size, tone }: Props) {
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const width = useWindowWidth();
  const [position, setPosition] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const opened = useContext(MenuOpenContext);
  const isOpen = position !== null;
  useEffect(() => {
    if (!opened || !isOpen) return;
    opened(true);
    return () => opened(false);
  }, [opened, isOpen]);

  function open() {
    trigger.current?.measureInWindow((x, y, w, h) => {
      const top = y + h + 4;
      // Open towards the side with room, so a trigger near the left edge doesn't push the menu off screen
      setPosition(
        x + w / 2 < width / 2 ? { top, left: Math.max(8, x) } : { top, right: Math.max(8, width - (x + w)) },
      );
    });
  }

  function close() {
    setPosition(null);
  }

  function run(action: MenuAction) {
    close();
    // iOS drops an Alert presented while a Modal is still closing, so wait for the fade-out
    setTimeout(action.onPress, Platform.OS === 'ios' ? 300 : 0);
  }

  return (
    <>
      <IconButton ref={trigger} icon={DotsThreeIcon} label={label} onPress={open} size={size} tone={tone} />

      <Modal visible={position !== null} transparent animationType="fade" onRequestClose={close}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={close} style={StyleSheet.absoluteFill} />
        {position ? (
          <View accessibilityRole="menu" style={[styles.menu, position]}>
            {actions.map((action, index) => (
              // The divider sits on a wrapper so the item's rounded focus ring doesn't bend it
              <View key={action.label} style={index > 0 && styles.divider}>
                <MenuItem action={action} onPress={() => run(action)} />
              </View>
            ))}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

function MenuItem({ action, onPress }: { action: MenuAction; onPress: () => void }) {
  const IconComponent = action.icon;
  const color = action.destructive ? colors.accent : colors.text;

  return (
    <Pressable
      {...insetFocusRing}
      {...instantPress}
      accessibilityRole="menuitem"
      onPress={withTap(onPress)}
      style={(state) => [styles.item, fillStyle(interaction(state))]}
    >
      {IconComponent ? <IconComponent size={20} color={color} /> : null}
      <Text variant={action.destructive ? 'bodyStrong' : 'body'} color={color}>
        {action.label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menu: {
    position: 'absolute',
    minWidth: 200,
    borderRadius: radius.medium,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
    ...shadow.raised,
  },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.m, paddingHorizontal: 18 },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
});

