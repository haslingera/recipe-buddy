import { Text as NativeText, StyleSheet, type TextProps } from 'react-native';

import { colors, fonts, textStyles, type TextVariant } from '@/theme';

type Props = TextProps & {
  variant?: TextVariant;
  color?: string;
  /**
   * Some words inside another `Text`, in its size: `strong` in semibold, `crossed` struck through and in grey, for what
   * no longer holds (an ingredient of a step that was swapped). The variant is then the surrounding text's.
   */
  mark?: 'strong' | 'crossed';
};

/** All text in the app goes through this, so fonts and sizes come from the theme. */
export function Text({ variant = 'body', color, mark, style, ...props }: Props) {
  if (mark) return <NativeText style={[styles[mark], color ? { color } : null, style]} {...props} />;
  return <NativeText style={[textStyles[variant], color ? { color } : null, style]} {...props} />;
}

const styles = StyleSheet.create({
  strong: { fontFamily: fonts.bodySemiBold },
  // The line in the text's own color: Android takes no other
  crossed: { color: colors.muted, textDecorationLine: 'line-through' },
});
