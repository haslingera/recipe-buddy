import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { Animated } from './animated';
import { CheckDrawing } from './icons';

type Props = { size: number; color: string; progress: Animated.Value };

// Where the line starts and ends across the drawing, with a little room for its round ends
const from = 0.14;
const to = 0.86;

/**
 * `CheckDrawing` following an animated value: how much of the check is drawn. The line runs from left to right all the
 * way, so uncovering it from the left looks like drawing it: a window slides over the whole check, which stays where it
 * is. Only transforms move, so the native driver can run it (an animated SVG prop can't, and following the value in
 * state rendered every check on every frame). The web sets the line's dash instead (DrawnCheck.web.tsx).
 */
export function DrawnCheck({ size, color, progress }: Props) {
  const slide = useMemo(
    () => ({
      window: progress.interpolate({ inputRange: [0, 1], outputRange: [size * (from - 1), size * (to - 1)] }),
      check: progress.interpolate({ inputRange: [0, 1], outputRange: [size * (1 - from), size * (1 - to)] }),
    }),
    [progress, size],
  );
  return (
    <View style={{ width: size, height: size }}>
      <Animated.View style={[styles.window, { transform: [{ translateX: slide.window }] }]}>
        <Animated.View style={{ transform: [{ translateX: slide.check }] }}>
          <CheckDrawing size={size} color={color} progress={1} />
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  window: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
});
