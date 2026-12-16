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

  // Shown only: small and quiet, the stars given and no outlines for the ones missing
  if (!onChange) {
    return (
      <View style={styles.row} accessibilityRole="image" accessibilityLabel={label}>
        {stars.filter((star) => star <= (value ?? 0)).map((star) => (
          <StarFilledIcon key={star} size={12} color={colors.mustard} />
        ))}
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
            // React Native Web ignores accessibilityState, so the web says which star is chosen through aria-checked
            aria-checked={value === star}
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

/** The room around each pressable star, between its box and the star drawn in it: a screen pulls the stars out by it
 * to line them up with the text beside them (the stars only shown have none). */
StarRating.room = (controlMetrics('small').height - 24) / 2;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  star: { alignItems: 'center', justifyContent: 'center', borderRadius: 18 },
});
