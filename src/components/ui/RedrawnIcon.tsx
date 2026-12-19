import { useEffect, useState } from 'react';
import Svg, { Path } from 'react-native-svg';

import type { Animated } from './animated';
import type { DrawnPath } from './tabGestureShapes';

type Props = { size: number; color: string; progress: Animated.Value; draw: (progress: number) => DrawnPath[] };

/**
 * An icon drawn again from an animated value (a tab's gesture that changes the drawing itself, `TabGestureIcon`). An
 * animated SVG prop doesn't work on every platform, so on iOS and Android the value is followed in state, as
 * `DrawnCheck` does; the web writes it to the elements (RedrawnIcon.web.tsx).
 */
export function RedrawnIcon({ size, color, progress, draw }: Props) {
  const [at, setAt] = useState(() => (progress as unknown as { __getValue(): number }).__getValue());
  useEffect(() => {
    const id = progress.addListener(({ value }) => setAt(value));
    return () => progress.removeListener(id);
  }, [progress]);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {draw(at).map((shape, index) => (
        <Path key={index} fill={color} fillRule={shape.evenOdd ? 'evenodd' : 'nonzero'} d={shape.d} />
      ))}
    </Svg>
  );
}
