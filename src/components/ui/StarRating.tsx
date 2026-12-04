import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { withTap } from './haptics';
import { StarFilledIcon, StarIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { insetFocusRing } from './focusRing';
import { controlMetrics } from './size';
import { fillStyle, useFills } from './surface';

const stars = [1, 2, 3, 4, 5];

type Props = {
  /** 1 to 5, or null when not rated. */
  value: number | null;
  /** Without it the stars are only shown (small, e.g. in a list row). Pressing the current star again clears the rating (null). */
  onChange?: (value: number | null) => void;
  /** Accessible name of the whole rating. */
  label: string;
  /** Accessible name of one star, e.g. "3 of 5 stars". */
  starLabel?: (count: number) => string;
};

/** A rating of five stars: mustard and filled up to the value, an outline after it. */
export function StarRating({ value, onChange, label, starLabel }: Props) {
  const fills = useFills();
  const metrics = controlMetrics('small');

  // Shown only: small and not asking to be pressed
  if (!onChange) {
    return (
      <View style={styles.row} accessibilityRole="image" accessibilityLabel={label}>
        {stars.map((star) => {
          const Star = star <= (value ?? 0) ? StarFilledIcon : StarIcon;
          return <Star key={star} size={14} color={star <= (value ?? 0) ? colors.mustard : colors.borderStrong} />;
        })}
      </View>
    );
  }

  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {stars.map((star) => {
        const on = star <= (value ?? 0);
        const Star = on ? StarFilledIcon : StarIcon;
        return (
          <Pressable
            {...instantPress}
            key={star}
            accessibilityRole="radio"
            accessibilityLabel={starLabel?.(star)}
            accessibilityState={{ checked: value === star }}
            onPress={withTap(() => onChange(value === star ? null : star))}
            hitSlop={metrics.hitSlop}
            style={(state) => [styles.star, { width: metrics.height, height: metrics.height }, insetFocusRing, fillStyle(interaction(state), fills)]}
          >
            <Star size={24} color={on ? colors.mustard : colors.borderStrong} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  star: { alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
});
