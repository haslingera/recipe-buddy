import { useLayoutEffect, useRef } from 'react';
import Svg, { Path } from 'react-native-svg';

import type { Animated } from './animated';
import { checkLine } from './icons';

type Props = { size: number; color: string; progress: Animated.Value };

/** The line's element, inside react-native-svg's web shape. */
type Shape = { elementRef?: { current: SVGElement | null } };

/**
 * `CheckDrawing` following an animated value, on the web: each frame sets the line's dash on the element itself, so
 * drawing a check renders nothing (in state, every frame of every check drawn was a render of the whole mark).
 */
export function DrawnCheck({ size, color, progress }: Props) {
  const shape = useRef<Shape | null>(null);
  // Before the first paint, so an unticked mark never shows its whole check for a frame
  useLayoutEffect(() => {
    const draw = (value: number) => {
      const element = shape.current?.elementRef?.current;
      if (!element) return;
      element.style.strokeDashoffset = String(checkLine.length * (1 - value));
      // Nothing at all at 0: a round cap on an empty dash would still leave a dot
      element.style.visibility = value > 0 ? 'visible' : 'hidden';
    };
    draw((progress as unknown as { __getValue(): number }).__getValue());
    const id = progress.addListener(({ value }) => draw(value));
    return () => progress.removeListener(id);
  }, [progress]);
  return (
    <Svg width={size} height={size} viewBox={checkLine.viewBox} fill="none">
      <Path
        ref={shape as never}
        d={checkLine.d}
        stroke={color}
        strokeWidth={checkLine.width}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeDasharray={`${checkLine.length} ${checkLine.length}`}
      />
    </Svg>
  );
}
