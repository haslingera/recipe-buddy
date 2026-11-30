import { Pressable, StyleSheet, View } from 'react-native';

import { colors, fonts, radius, spacing } from '@/theme';

import { haptics } from './haptics';
import { CheckIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { controlMetrics } from './size';
import { fillStyle, useFills } from './surface';
import { Tappable } from './Tappable';
import { Text } from './Text';

type Props = {
  /** Shown bold before the label, e.g. a quantity "400 g". */
  value?: string;
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
};

const mark = 24;

/** A row to tick off: a round mark, then the text. The whole row is the checkbox; ticked, its text steps back. */
export function CheckRow({ value, label, checked, onChange }: Props) {
  const { height } = controlMetrics('default');
  const fills = useFills();
  const color = checked ? colors.muted : colors.text;

  return (
    <Pressable
      {...instantPress}
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      aria-checked={checked}
      onPress={() => {
        haptics.select();
        onChange(!checked);
      }}
      style={(state) => [styles.row, { minHeight: height }, fillStyle(interaction(state), fills)]}
    >
      <View style={[styles.mark, checked && styles.checked]}>
        {checked ? <CheckIcon size={20} color={colors.onAccent} /> : null}
      </View>
      <Text style={styles.text} color={color}>
        {value ? (
          <Text style={styles.value} color={color}>
            {`${value} `}
          </Text>
        ) : null}
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // A pill pulled back by its own padding, so the mark sits on the content's left edge (as in a Tappable row)
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.m,
    marginHorizontal: -Tappable.inset,
    paddingHorizontal: Tappable.inset,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  mark: {
    width: mark,
    height: mark,
    borderRadius: mark / 2,
    borderWidth: 2,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checked: { borderColor: colors.green, backgroundColor: colors.green },
  text: { flex: 1, fontSize: 17, lineHeight: 24 },
  value: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 24 },
});
