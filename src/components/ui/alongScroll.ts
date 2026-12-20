import { useEffect, type RefObject } from 'react';

/** Puts `@keyframes` rules in the document once per name. */
function keyframes(name: string, body: string) {
  if (typeof document === 'undefined' || document.getElementById(name)) return;
  const style = document.createElement('style');
  style.id = name;
  style.textContent = `@keyframes ${name} { ${body} }`;
  document.head.appendChild(style);
}

/** Runs the keyframes `name` on the element along the timeline, between two scroll offsets. */
export function useAlongScroll(ref: RefObject<unknown>, timeline: string | null, name: string, body: string, from: number, to: number) {
  useEffect(() => {
    const element = ref.current as HTMLElement | null;
    if (!timeline || !element?.style) return;
    keyframes(name, body);
    element.style.setProperty('animation', `${name} linear both`);
    element.style.setProperty('animation-timeline', timeline);
    element.style.setProperty('animation-range', `${from}px ${to}px`);
    return () => {
      element.style.removeProperty('animation');
      element.style.removeProperty('animation-timeline');
      element.style.removeProperty('animation-range');
    };
  }, [ref, timeline, name, body, from, to]);
}
