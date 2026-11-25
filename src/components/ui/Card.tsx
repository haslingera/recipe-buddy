import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { colors, radius, spacing } from '@/theme';

import { withTap } from './haptics';
import { instantPress, interaction } from './interaction';

type Props = {
  children: ReactNode;
  /** Makes the whole card tappable. */
  onPress?: () => void;
  accessibilityRole?: 'link' | 'button';
  /** Runs edge to edge across the top of the card, above the content, e.g. a Photo. */
  media?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

export function Card({ children, onPress, accessibilityRole = 'button', media, style }: Props) {
  const content = (
    <>
      {media}
      <View style={styles.body}>{children}</View>
    </>
  );
  if (!onPress) return <View style={[styles.card, style]}>{content}</View>;

  return (
    <Pressable
      {...instantPress}
      accessibilityRole={accessibilityRole}
      onPress={withTap(onPress)}
      style={(state) => [styles.card, style, interaction(state) && styles.active]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.medium,
    borderWidth: 1.5,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  body: { padding: 18, gap: spacing.xs },
  // Hovered and pressed: the frame darkens
  active: { borderColor: colors.borderStrong },
});
