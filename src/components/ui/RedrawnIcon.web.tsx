import { useLayoutEffect, useRef } from 'react';
import Svg, { Path } from 'react-native-svg';

import type { Animated } from './animated';
import type { DrawnPath } from './tabGestureShapes';

type Props = { size: number; color: string; progress: Animated.Value; draw: (progress: number) => DrawnPath[] };

/** A path's element, inside react-native-svg's web shape. */
type Shape = { elementRef?: { current: SVGElement | null } } | null;

/**
 * An icon drawn again from an animated value, on the web: each frame sets the paths' `d` on the elements themselves, so
 * the gesture renders nothing (see `DrawnCheck.web.tsx`).
 */
export function RedrawnIcon({ size, color, progress, draw }: Props) {
  const shapes = useRef<Shape[]>([]);
  const rest = draw(0);
  useLayoutEffect(() => {
    const update = (value: number) =>
      draw(value).forEach((shape, index) => shapes.current[index]?.elementRef?.current?.setAttribute('d', shape.d));
    update((progress as unknown as { __getValue(): number }).__getValue());
    const id = progress.addListener(({ value }) => update(value));
    return () => progress.removeListener(id);
  }, [progress, draw]);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {rest.map((shape, index) => (
        <Path
          key={index}
          ref={((element: Shape) => (shapes.current[index] = element)) as never}
          fill={color}
          fillRule={shape.evenOdd ? 'evenodd' : 'nonzero'}
          d={shape.d}
        />
      ))}
    </Svg>
  );
}
