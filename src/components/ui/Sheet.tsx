import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { colors, radius, shadow, spacing } from '@/theme';

import { SurfaceContext } from './surface';

type Props = {
  children: ReactNode;
  onClose: () => void;
  /** Accessible name of the dimmed backdrop, which closes the sheet when tapped. */
  closeLabel: string;
};

/** Content on top of the screen: a sheet from the bottom on a phone, a centered card on a wide screen. */
export function Sheet({ children, onClose, closeLabel }: Props) {
  const { width } = useWindowDimensions();
  const sheet = width < 600;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={[styles.container, sheet ? styles.bottom : styles.center]}>
        <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={styles.backdrop} />
        <View style={[styles.panel, sheet ? styles.sheet : styles.card]}>
          <SurfaceContext.Provider value="raised">{children}</SurfaceContext.Provider>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  bottom: { justifyContent: 'flex-end' },
  center: { justifyContent: 'center', alignItems: 'center' },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(42, 29, 22, 0.4)' },
  panel: { backgroundColor: colors.surface, padding: spacing.xl, gap: spacing.l, ...shadow.raised },
  sheet: { borderTopLeftRadius: radius.large, borderTopRightRadius: radius.large },
  card: { width: '100%', maxWidth: 440, borderRadius: radius.large },
});
