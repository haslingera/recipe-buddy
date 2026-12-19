import { useEffect, useRef, useState } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';
import { forkKnifeFilled, type Icon } from './icons';
import { RedrawnIcon } from './RedrawnIcon';
import { bookWritten, slidersTuned } from './tabGestureShapes';

/**
 * The small thing a tab's object does as the tab becomes selected (approved in `docs/mocks/tab-icon-motion.html`):
 * - `lean`: the fork and knife lean toward each other a touch and stand up again (Recipes)
 * - `write`: the cookbook's two lines are pulled back and written out again from the left (Cookbooks)
 * - `setDown`: the basket is lifted and set down (the grocery list)
 * - `tune`: the sliders' knobs slide apart and back, the bars following them (Settings)
 */
export type TabGesture = 'lean' | 'write' | 'setDown' | 'tune';

type Props = {
  gesture: TabGesture;
  /** The filled icon (`lean`, `write` and `tune` draw their own from its shapes, the same at rest). */
  icon: Icon;
  size: number;
  color: string;
  /** Changing it plays the gesture once (not while it is still playing); 0 never plays, so a tab selected from the start stays still. */
  play: number;
};

// Times and curves, as in the mock. One soft curve, easing in and out, runs over the whole gesture, the keyframes being
// points along it. Calm and unhurried on purpose: quicker and larger read as aggressive on the phone
const gentle = Easing.bezier(0.37, 0, 0.63, 1);
const timing: Record<TabGesture, { duration: number; easing: (value: number) => number }> = {
  lean: { duration: 480, easing: gentle },
  write: { duration: 480, easing: gentle },
  setDown: { duration: 480, easing: gentle },
  tune: { duration: 440, easing: gentle },
};

// Where the fork and the knife turn: the middle of each one's bottom, in the 24-unit box
const forkFoot = { x: 8.15, y: 22.7 };
const knifeFoot = { x: 16.35, y: 21.95 };

/**
 * A selected tab's filled icon that plays its gesture (`TabGesture`) whenever `play` changes. Only the icon moves,
 * inside its own box, so nothing around it shifts. With reduced motion it stays still. Transforms run on the native
 * driver; `write` and `tune` redraw the icon, which follows the value on the JS thread (`RedrawnIcon`).
 */
export function TabGestureIcon({ gesture, icon: FilledIcon, size, color, play }: Props) {
  const reduce = useReduceMotion();
  const [progress] = useState(() => new Animated.Value(0));
  // From 0, as it mounts with the tab becoming selected: a `play` above 0 then is that change, and plays
  const played = useRef(0);

  const running = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    if (play === played.current) return;
    played.current = play;
    // Pressed again while it plays: it plays on to its end rather than jumping back to its start
    if (reduce || running.current) return;
    progress.setValue(0);
    const { duration, easing } = timing[gesture];
    const run = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing,
      // `write` and `tune` redraw the icon, which follows the value on the JS thread
      useNativeDriver: (gesture === 'lean' || gesture === 'setDown') && Platform.OS !== 'web',
    });
    running.current = run;
    run.start(() => {
      if (running.current === run) running.current = null;
    });
  }, [play, gesture, reduce, progress]);
  useEffect(() => () => running.current?.stop(), []);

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
        {part(forkKnifeFilled.fork, forkFoot, '4deg')}
        {part(forkKnifeFilled.knife, knifeFoot, '-4deg')}
      </View>
    );
  }

  if (gesture === 'tune') return <RedrawnIcon size={size} color={color} progress={progress} draw={slidersTuned} />;

  if (gesture === 'write') return <RedrawnIcon size={size} color={color} progress={progress} draw={bookWritten} />;

  if (gesture === 'setDown') {
    return (
      <Animated.View
        style={[
          box,
          {
            // Standing on its bottom edge, so the squash lands on the table
            transformOrigin: '50% 100%',
            transform: [
              { translateY: progress.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [0, -1.5, 0, 0] }) },
              { scaleY: progress.interpolate({ inputRange: [0, 0.35, 0.7, 1], outputRange: [1, 1.015, 0.975, 1] }) },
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
