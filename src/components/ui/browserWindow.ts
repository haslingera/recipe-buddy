let probe: HTMLElement | null = null;
let measured = { width: 0, height: 0, small: 0 };

/** Web only: how tall the window is with the browser's own bars there (`svh`), whether or not they are now. */
export function smallWindow(): number {
  // It only changes with the window
  if (measured.width === window.innerWidth && measured.height === window.innerHeight) return measured.small;
  if (!probe) {
    probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true');
    probe.style.cssText = 'position:absolute;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none;contain:strict';
    document.body.appendChild(probe);
  }
  measured = { width: window.innerWidth, height: window.innerHeight, small: Math.round(probe.getBoundingClientRect().height) };
  return measured.small;
}
