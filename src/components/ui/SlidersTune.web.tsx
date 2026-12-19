import { useLayoutEffect, useRef } from 'react';
import Svg, { Circle, Line } from 'react-native-svg';

import type { Animated } from './animated';
import { barWidth, knobRadius, slidersShape, tuneShift } from './slidersTune';

type Props = { size: number; color: string; progress: Animated.Value };

/** An element inside react-native-svg's web shape. */
type Shape = { elementRef?: { current: SVGElement | null } } | null;

/**
 * The filled sliders following an animated value, on the web: each frame sets the lines' ends and the knobs' centres on
 * the elements themselves, so the gesture renders nothing (see `DrawnCheck.web.tsx`).
 */
export function SlidersTune({ size, color, progress }: Props) {
  const lines = useRef<Shape[]>([]);
  const knobs = useRef<Shape[]>([]);
  const rest = slidersShape(0);
  useLayoutEffect(() => {
    const draw = (value: number) => {
      const shape = slidersShape(tuneShift(value));
      shape.lines.forEach((line, index) => {
        const element = lines.current[index]?.elementRef?.current;
        element?.setAttribute('x1', String(line.x1));
        element?.setAttribute('x2', String(line.x2));
      });
      shape.knobs.forEach((knob, index) => knobs.current[index]?.elementRef?.current?.setAttribute('cx', String(knob.cx)));
    };
    draw((progress as unknown as { __getValue(): number }).__getValue());
    const id = progress.addListener(({ value }) => draw(value));
    return () => progress.removeListener(id);
  }, [progress]);
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {rest.lines.map((line, index) => (
        <Line
          key={index}
          ref={((element: Shape) => (lines.current[index] = element)) as never}
          x1={line.x1}
          x2={line.x2}
          y1={line.y}
          y2={line.y}
          stroke={color}
          strokeWidth={barWidth}
          strokeLinecap="round"
        />
      ))}
      {rest.knobs.map((knob, index) => (
        <Circle
          key={index}
          ref={((element: Shape) => (knobs.current[index] = element)) as never}
          cx={knob.cx}
          cy={knob.cy}
          r={knobRadius}
          fill={color}
        />
      ))}
    </Svg>
  );
}
