import { Pressable, StyleSheet, View } from 'react-native';

import { colors } from '@/theme';

import { withTap } from './haptics';
import { StarFilledIcon } from './icons';
import { instantPress, interaction } from './interaction';
import { insetFocusRing } from './focusRing';

const stars = [1, 2, 3, 4, 5];

const starSize = 24;
/** The box of a pressable star: its room to press. The boxes stand side by side, so two never overlap. */
const starBox = 34;
/** Up to 44px to touch above and below; none at the sides, where the next star is. */
const starHitSlop = { top: 5, bottom: 5 };

// Hovered and pressed, a star itself gets darker; nothing is filled behind it
const givenColors = { idle: colors.mustard, hovered: colors.mustardHover, pressed: colors.mustardPressed };
const missingColors = { idle: colors.borderStrong, hovered: colors.borderStrongHover, pressed: colors.borderStrongPressed };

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

/** A rating of five stars: mustard up to the value, light grey after it, all of them filled. */
export function StarRating({ value, onChange, label, starLabel }: Props) {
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
        const shades = star <= (value ?? 0) ? givenColors : missingColors;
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
            style={[styles.star, insetFocusRing]}
          >
            {(state) => <StarFilledIcon size={starSize} color={shades[interaction(state) ?? 'idle']} />}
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
