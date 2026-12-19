import { useEffect, useRef, useState } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';
import { forkKnifeFilled, type Icon } from './icons';
import { SlidersTune } from './SlidersTune';

/**
 * The small thing a tab's object does as the tab becomes selected (approved in `docs/mocks/tab-icon-motion.html`):
 * - `lean`: the fork and knife lean toward each other a touch and stand up again (Recipes)
 * - `open`: the cookbook's cover lifts a little, as if it fell open (Cookbooks)
 * - `setDown`: the basket is lifted and set down (the grocery list)
 * - `tune`: the sliders' knobs slide apart and back, the bars following them (Settings)
 */
export type TabGesture = 'lean' | 'open' | 'setDown' | 'tune';

type Props = {
  gesture: TabGesture;
  /** The filled icon (`lean` and `tune` draw their own from its shapes, the same at rest). */
  icon: Icon;
  size: number;
  color: string;
  /** Changing it plays the gesture once; 0 never plays, so a tab that is selected from the start stays still. */
  play: number;
};

// Times and curves, as in the mock. The curve runs over the whole gesture, the keyframes being points along it
const out = Easing.bezier(0.2, 0, 0, 1);
const inOut = Easing.bezier(0.42, 0, 0.58, 1);
const timing: Record<TabGesture, { duration: number; easing: (value: number) => number }> = {
  lean: { duration: 300, easing: out },
  open: { duration: 320, easing: out },
  setDown: { duration: 320, easing: inOut },
  // Out fast and settling in: anything slower read as sluggish beside the others
  tune: { duration: 260, easing: Easing.out(Easing.cubic) },
};

// Where the fork and the knife turn: the middle of each one's bottom, in the 24-unit box
const forkFoot = { x: 8.15, y: 22.7 };
const knifeFoot = { x: 16.35, y: 21.95 };

/**
 * A selected tab's filled icon that plays its gesture (`TabGesture`) whenever `play` changes. Only the icon moves,
 * inside its own box, so nothing around it shifts. With reduced motion it stays still. Transforms run on the native
 * driver; `tune` redraws its bars and knobs, which follows the value on the JS thread (`SlidersTune`).
 */
export function TabGestureIcon({ gesture, icon: FilledIcon, size, color, play }: Props) {
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));
  // From 0, as it mounts with the tab becoming selected: a `play` above 0 then is that change, and plays
  const played = useRef(0);

  useEffect(() => {
    if (play === played.current) return;
    played.current = play;
    if (reduce) return;
    progress.setValue(0);
    const { duration, easing } = timing[gesture];
    const run = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing,
      useNativeDriver: gesture !== 'tune' && Platform.OS !== 'web',
    });
    run.start();
    return () => run.stop();
  }, [play, gesture, reduce, progress]);

  const box = { width: size, height: size };
  const unit = size / 24;

  if (gesture === 'lean') {
    const part = (d: string, foot: { x: number; y: number }, lean: string) => (
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transformOrigin: `${foot.x * unit}px ${foot.y * unit}px`,
            transform: [{ rotate: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: ['0deg', lean, '0deg'] }) }],
          },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 24 24">
          <Path fill={color} d={d} />
        </Svg>
      </Animated.View>
    );
    return (
      <View style={box}>
        {part(forkKnifeFilled.fork, forkFoot, '6deg')}
        {part(forkKnifeFilled.knife, knifeFoot, '-6deg')}
      </View>
    );
  }

  if (gesture === 'tune') return <SlidersTune size={size} color={color} progress={progress} />;

  if (gesture === 'open') {
    return (
      <Animated.View
        style={[
          box,
          {
            // Turning about the spine, so the cover lifts away from the page
            transformOrigin: '15% 50%',
            transform: [
              { perspective: 40 },
              { rotateY: progress.interpolate({ inputRange: [0, 0.4, 1], outputRange: ['0deg', '-38deg', '0deg'] }) },
            ],
          },
        ]}
      >
        <FilledIcon size={size} color={color} />
      </Animated.View>
    );
  }

  if (gesture === 'setDown') {
    return (
      <Animated.View
        style={[
          box,
          {
            // Standing on its bottom edge, so the squash lands on the table
            transformOrigin: '50% 100%',
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, -2, 0, 0] }) },
              { scaleY: progress.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [1, 1.02, 0.96, 1] }) },
            ],
          },
        ]}
      >
        <FilledIcon size={size} color={color} />
      </Animated.View>
    );
  }

  return null;
}
