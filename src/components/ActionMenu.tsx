import { useRef, useState, type ComponentRef } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { colors, radius } from '@/theme';

export type MenuAction = {
  label: string;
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
        <View style={styles.dots}>
          <View style={styles.dot} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>
      </Pressable>

      <Modal visible={position !== null} transparent animationType="fade" onRequestClose={close}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={close} style={StyleSheet.absoluteFill} />
        {position ? (
          <View accessibilityRole="menu" style={[styles.menu, position]}>
            {actions.map((action, index) => (
              <Pressable
                key={action.label}
                accessibilityRole="menuitem"
                onPress={() => run(action)}
                style={({ pressed }) => [styles.item, index > 0 && styles.itemDivider, pressed && styles.itemPressed]}
              >
                <Text style={[styles.itemText, action.destructive && styles.destructive]}>{action.label}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  trigger: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dots: { flexDirection: 'row', gap: 4 },
  dot: { width: 5, height: 5, borderRadius: 2.5, backgroundColor: colors.text },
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
  item: { minHeight: 48, justifyContent: 'center', paddingHorizontal: 18 },
  itemDivider: { borderTopWidth: 1, borderTopColor: colors.border },
  itemPressed: { backgroundColor: colors.background },
  itemText: { fontSize: 16, color: colors.text },
  destructive: { color: colors.accent, fontWeight: '600' },
});
