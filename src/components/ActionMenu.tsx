import { Ellipsis, type LucideIcon } from 'lucide-react-native';
import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, radius } from '@/theme';

export type MenuAction = {
  label: string;
  icon?: LucideIcon;
  onPress: () => void;
  destructive?: boolean;
};

type Props = {
  /** Accessible name of the trigger button, e.g. "More actions". */
  label: string;
  closeLabel: string;
  actions: MenuAction[];
};

/** A "⋯" button that opens a small menu below itself. Works the same on iOS, Android and web. */
export function ActionMenu({ label, closeLabel, actions }: Props) {
  const trigger = useRef<ComponentRef<typeof View>>(null);
  const { width } = useWindowDimensions();
  const [position, setPosition] = useState<{ top: number; right: number } | null>(null);

  function open() {
    trigger.current?.measureInWindow((x, y, w, h) => {
      setPosition({ top: y + h + 4, right: Math.max(8, width - (x + w)) });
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
      <Pressable
        ref={trigger}
        accessibilityRole="button"
        accessibilityLabel={label}
        onPress={open}
        hitSlop={8}
        style={({ pressed }) => [styles.trigger, pressed && styles.pressed]}
      >
        <Ellipsis size={24} color={colors.text} strokeWidth={2.2} />
      </Pressable>

      <Modal visible={position !== null} transparent animationType="fade" onRequestClose={close}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={close} style={StyleSheet.absoluteFill} />
        {position ? (
          <View accessibilityRole="menu" style={[styles.menu, position]}>
            {actions.map((action, index) => {
              const Icon = action.icon;
              const color = action.destructive ? colors.accent : colors.text;
              return (
                <Pressable
                  key={action.label}
                  accessibilityRole="menuitem"
                  onPress={() => run(action)}
                  style={({ pressed }) => [styles.item, index > 0 && styles.itemDivider, pressed && styles.itemPressed]}
                >
                  {Icon ? <Icon size={20} color={color} strokeWidth={2} /> : null}
                  <Text style={[styles.itemText, action.destructive && styles.destructive]}>{action.label}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.6 },
  menu: {
    position: 'absolute',
    minWidth: 200,
    borderRadius: radius.medium,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
    shadowColor: colors.text,
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  item: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18 },
  itemDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  itemPressed: { backgroundColor: colors.background },
  itemText: { fontSize: 16, color: colors.text },
  destructive: { color: colors.accent, fontWeight: '600' },
});
