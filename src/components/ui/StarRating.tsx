import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { withTap } from './haptics';
import { StarFilledIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { insetFocusRing } from './focusRing';
import { fillStyle, useFills } from './surface';

const stars = [1, 2, 3, 4, 5];

const starSize = 24;
/** The box of a pressable star, which its hover fills. The boxes stand side by side, so two never overlap. */
const starBox = 34;
/** Up to 44px to touch above and below; none at the sides, where the next star is. */
const starHitSlop = { top: 5, bottom: 5 };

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

/** A rating of five stars: mustard and up to the value, light grey after it, all of them filled. */
export function StarRating({ value, onChange, label, starLabel }: Props) {
  const fills = useFills();

  // Shown only: small and quiet, the stars given and no grey ones for those missing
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
            hitSlop={starHitSlop}
            style={(state) => [styles.star, insetFocusRing, fillStyle(interaction(state), fills)]}
          >
            <StarFilledIcon size={starSize} color={on ? colors.mustard : colors.borderStrong} />
          </Pressable>
        );
      })}
    </View>
  );
}

/** The room around each pressable star, between its box and the star drawn in it: a screen pulls the stars out by it
 * to line them up with the text beside them (the stars only shown have none). */
StarRating.room = (starBox - starSize) / 2;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  star: { width: starBox, height: starBox, alignItems: 'center', justifyContent: 'center', borderRadius: starBox / 2 },
});
