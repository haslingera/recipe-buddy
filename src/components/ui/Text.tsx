import { Text as NativeText, type TextProps } from 'react-native';

import { textStyles, type TextVariant } from '@/theme';

type Props = TextProps & {
  variant?: TextVariant;
  color?: string;
};

/** All text in the app goes through this, so fonts and sizes come from the theme. */
export function Text({ variant = 'body', color, style, ...props }: Props) {
  return <NativeText style={[textStyles[variant], color ? { color } : null, style]} {...props} />;
}
