import { useEffect, useRef, useState } from 'react';
import { Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useReduceMotion } from './Appear';
import { Animated } from './animated';
import { forkKnifeFilled, type Icon } from './icons';
import { RedrawnIcon } from './RedrawnIcon';
import { bookWritten, bumpInput, bumpOutput, slidersTuned } from './tabGestureShapes';

/**
 * The small thing a tab's object does as the tab becomes selected (approved in `docs/mocks/tab-icon-motion.html`):
 * - `lean`: the fork and knife lean toward each other a touch and stand up again (Recipes)
 * - `write`: the cookbook's two lines are pulled back and written out again from the left (Cookbooks)
 * - `setDown`: the basket is lifted 2px and set down (the grocery list)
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

// Every gesture takes the same time and runs evenly, its shape being `gestureBump` (out at once, back softly), so the four
// feel alike: a gesture with steps of its own (the basket's squash after its lift) read as late beside the others
const duration = 460;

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
    const run = Animated.timing(progress, {
      toValue: 1,
      duration,
      easing: Easing.linear,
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
  // The gesture's shape scaled to how far it goes
  const bump = (to: number) => progress.interpolate({ inputRange: bumpInput, outputRange: bumpOutput.map((at) => at * to) });
  const unit = size / 24;

  if (gesture === 'lean') {
    const part = (d: string, foot: { x: number; y: number }, lean: number) => (
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          {
            transformOrigin: `${foot.x * unit}px ${foot.y * unit}px`,
            transform: [{ rotate: progress.interpolate({ inputRange: bumpInput, outputRange: bumpOutput.map((at) => `${at * lean}deg`) }) }],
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
        {part(forkKnifeFilled.fork, forkFoot, 4)}
        {part(forkKnifeFilled.knife, knifeFoot, -4)}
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
            // Lifted and set down again
            transform: [{ translateY: bump(-2) }],
          },
        ]}
      >
        <FilledIcon size={size} color={color} />
      </Animated.View>
    );
  }

  return null;
}
