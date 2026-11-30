import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, radius, shadow, spacing } from '@/theme';

import { Appear } from './Appear';

type Props = {
  children: ReactNode;
  onClose: () => void;
  /** Accessible name of the dimmed backdrop, which closes the sheet when tapped. */
  closeLabel: string;
};

/** Content on top of the screen: a sheet from the bottom on a phone, a centered card on a wide screen. */
export function Sheet({ children, onClose, closeLabel }: Props) {
  const { width, height } = useWindowDimensions();
  const sheet = width < 600;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={[styles.container, sheet ? styles.bottom : styles.center]}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={styles.backdrop} />
        <Appear distance={sheet ? 64 : 16} style={sheet ? styles.sheetWrap : styles.cardWrap}>
          {/* Never taller than most of the screen; content that can get longer scrolls in a view of its own */}
          <View style={[styles.panel, sheet ? styles.sheet : styles.card, { maxHeight: height * 0.85 }]}>{children}</View>
        </Appear>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: colors.scrim },
  sheetWrap: { width: '100%' },
  // As wide as the window to center the card, so it must let clicks beside the card through to the backdrop
  cardWrap: { width: '100%', alignItems: 'center', pointerEvents: 'box-none' },
  panel: { backgroundColor: colors.surface, padding: spacing.xl, gap: spacing.l, ...shadow.raised },
  sheet: { borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
  card: { width: '100%', maxWidth: 440, borderRadius: radius.large },
});
