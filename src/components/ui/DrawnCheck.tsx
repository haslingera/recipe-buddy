import { useEffect, useState } from 'react';

import type { Animated } from './animated';
import { CheckDrawing } from './icons';

type Props = { size: number; color: string; progress: Animated.Value };

/**
 * `CheckDrawing` following an animated value: how much of the check is drawn. An animated SVG prop doesn't work on every
 * platform, so on iOS and Android the value is followed in state; the web writes it to the line (DrawnCheck.web.tsx).
 */
export function DrawnCheck({ size, color, progress }: Props) {
  const [drawn, setDrawn] = useState(() => (progress as unknown as { __getValue(): number }).__getValue());
  useEffect(() => {
    const id = progress.addListener(({ value }) => setDrawn(value));
    return () => progress.removeListener(id);
  }, [progress]);
  return <CheckDrawing size={size} color={color} progress={drawn} />;
}
