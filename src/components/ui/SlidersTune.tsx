import { useEffect, useState } from 'react';
import Svg, { Circle, Line } from 'react-native-svg';

import type { Animated } from './animated';
import { barWidth, knobRadius, slidersShape, tuneShift } from './slidersTune';

type Props = { size: number; color: string; progress: Animated.Value };

/**
 * The filled sliders following an animated value (the tune gesture of the Settings tab). An animated SVG prop doesn't
 * work on every platform, so on iOS and Android the value is followed in state, as `DrawnCheck` does; the web writes it to
 * the elements (SlidersTune.web.tsx).
 */
export function SlidersTune({ size, color, progress }: Props) {
  const [at, setAt] = useState(() => (progress as unknown as { __getValue(): number }).__getValue());
  useEffect(() => {
    const id = progress.addListener(({ value }) => setAt(value));
    return () => progress.removeListener(id);
  }, [progress]);
  const shape = slidersShape(tuneShift(at));
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {shape.lines.map((line, index) => (
        <Line key={index} x1={line.x1} x2={line.x2} y1={line.y} y2={line.y} stroke={color} strokeWidth={barWidth} strokeLinecap="round" />
      ))}
      {shape.knobs.map((knob, index) => (
        <Circle key={index} cx={knob.cx} cy={knob.cy} r={knobRadius} fill={color} />
      ))}
    </Svg>
  );
}
