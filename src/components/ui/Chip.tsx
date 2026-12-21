import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { colors, radius } from '@/theme';

import { haptics } from './haptics';
import { quietTouchPress } from './interaction';
import { Text } from './Text';

export type ChipTone = 'neutral' | 'mustard' | 'peach' | 'green' | 'quiet';

const backgrounds: Record<ChipTone, string> = {
  neutral: colors.surface,
  mustard: colors.mustard,
  peach: colors.peach,
  green: colors.green,
  // A recipe's tags: there, but not asking to be looked at
  quiet: colors.track,
};

type Props = {
  label: string;
  tone?: ChipTone;
  /**
   * Holding the chip (touch, or a long click), e.g. a recipe's tag opening its sheet. Only then is the chip pressable:
   * it shows the pressed shade once a finger stays (so a scroll starting on it doesn't flash it) and gives a haptic
   * tap, but has no hover look, no pointer and a short tap does nothing. It isn't announced as a button or a stop for
   * the Tab key: screen readers offer the hold as an action (`longPressLabel`); the keyboard's way in is elsewhere
   * (Settings › Tags).
   */
  onLongPress?: () => void;
  /** What holding does, for screen readers, which offer it as an action. Needed with `onLongPress`. */
  longPressLabel?: string;
};

/** A small label for facts such as time or servings, or a recipe's tags (`quiet`). */
export function Chip({ label, tone = 'neutral', onLongPress, longPressLabel }: Props) {
  const look = [styles.chip, { backgroundColor: backgrounds[tone] }, tone === 'neutral' && styles.outlined];
  const text = (
    <Text variant="label" color={tone === 'green' ? colors.onAccent : colors.text} style={styles.text}>
      {label}
    </Text>
  );
  if (!onLongPress) return <View style={look}>{text}</View>;

  const hold = () => {
    haptics.tap();
    onLongPress();
  };
  return (
    <Pressable
      {...quietTouchPress}
      accessibilityLabel={label}
      accessibilityActions={[{ name: 'longpress', label: longPressLabel }]}
      onAccessibilityAction={(event) => {
        if (event.nativeEvent.actionName === 'longpress') hold();
      }}
      onLongPress={hold}
      style={({ pressed }) => [look, styles.holdable, pressed && tone === 'quiet' && styles.quietPressed]}
    >
      {text}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill },
  outlined: { borderWidth: 1.5, borderColor: colors.border, paddingVertical: 5.5 },
  text: { fontSize: 13, lineHeight: 18 },
  // Holding it on the web must not select its text or open the browser's menu for it
  holdable: Platform.OS === 'web' ? ({ userSelect: 'none', WebkitTouchCallout: 'none', cursor: 'default' } as object) : {},
  quietPressed: { backgroundColor: colors.trackPressed },
});
