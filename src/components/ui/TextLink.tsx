import { Text as NativeText } from 'react-native';

import { colors, fonts } from '@/theme';

import { haptics } from './haptics';

type Props = {
  label: string;
  onPress: () => void;
  /** "link" when it opens something elsewhere, like a website; "button" (default) when it acts in the app. */
  role?: 'button' | 'link';
};

/**
 * An action written into a line of text, e.g. "olive oil, onion · Change ingredients": accent and a little bolder than
 * the text around it, no frame. Put it inside a `Text`, whose size it takes.
 */
export function TextLink({ label, onPress, role = 'button' }: Props) {
  return (
    <NativeText
      accessibilityRole={role}
      onPress={() => {
        haptics.tap();
        onPress();
      }}
      style={{ color: colors.accent, fontFamily: fonts.bodySemiBold }}
    >
      {label}
    </NativeText>
  );
}
