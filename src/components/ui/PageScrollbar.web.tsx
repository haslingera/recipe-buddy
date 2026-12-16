import { useEffect, useRef, useState, type CSSProperties } from 'react';

import { colors, motion } from '@/theme';

/** Where there is a mouse: the browser's scrollbar there takes room beside the page, which the sheet can't paint. */
const mouseQuery = '(hover: hover) and (pointer: fine)';
/** How long the thumb stays after the page stopped scrolling. */
const linger = 1000;
/** Room between the thumb and the window's edge, and at the ends of its track. */
const edge = 3;
const width = 6;
const widthHovered = 9;
const minLength = 32;
/** How near the window's right edge the pointer brings the thumb back, so it can be found to drag. */
const reach = 16;

type Thumb = { top: number; height: number; right: number };

/**
 * The page's scrollbar in a browser with a mouse: a thin thumb that floats over the sheet's right edge while the page
 * scrolls, or while the pointer is near that edge, and fades out a moment after, like a Mac's. The browser's own
 * scrollbar is hidden on pages (`WebStyles`), as it would take room beside the page that the sheet can't reach, and
 * keeping that room on both sides (so the column stays centred) left a strip of the frame at each side of the sheet.
 * One for the whole app: it follows whichever page (`pageScroll`) scrolls or is under the pointer. The thumb can be
 * dragged. Nothing on a touch screen, where the browser's own scrollbar floats already.
 */
export function PageScrollbar() {
  const [mouse, setMouse] = useState(false);
  const [thumb, setThumb] = useState<Thumb | null>(null);
  const [shown, setShown] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [dragging, setDragging] = useState(false);
  const page = useRef<HTMLElement | null>(null);
  const drag = useRef<{ y: number; scrollTop: number; ratio: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const query = matchMedia(mouseQuery);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const follow = () => {
      setMouse(query.matches);
      setReduce(reduced.matches);
    };
    follow();
    query.addEventListener('change', follow);
    reduced.addEventListener('change', follow);
    return () => {
      query.removeEventListener('change', follow);
      reduced.removeEventListener('change', follow);
    };
  }, []);

  useEffect(() => {
    if (!mouse) return;
    // Where the thumb is for a page, or none when the page fits
    const measure = (element: HTMLElement): Thumb | null => {
      const { scrollHeight, clientHeight, scrollTop } = element;
      if (scrollHeight <= clientHeight + 1) return null;
      const rect = element.getBoundingClientRect();
      const track = rect.height - 2 * edge;
      const height = Math.max(minLength, (track * clientHeight) / scrollHeight);
      const travel = track - height;
      const top = rect.top + edge + (travel * scrollTop) / (scrollHeight - clientHeight);
      return { top, height, right: window.innerWidth - rect.right + edge };
    };
    const hideLater = () => {
      clearTimeout(timer.current);
      timer.current = setTimeout(() => {
        if (!drag.current) setShown(false);
      }, linger);
    };
    const show = (element: HTMLElement) => {
      page.current = element;
      const next = measure(element);
      setThumb(next);
      setShown(Boolean(next));
      hideLater();
    };
    const pageOf = (target: EventTarget | null) =>
      target instanceof Element ? (target.closest('[data-page-scroll="true"]') as HTMLElement | null) : null;
    const onScroll = (event: Event) => {
      const element = event.target instanceof HTMLElement && event.target.dataset.pageScroll === 'true' ? event.target : null;
      if (element) show(element);
    };
    const onMove = (event: PointerEvent) => {
      if (drag.current) {
        const element = page.current;
        if (!element) return;
        element.scrollTop = drag.current.scrollTop + (event.clientY - drag.current.y) * drag.current.ratio;
        return;
      }
      if (event.clientX < window.innerWidth - reach) return;
      const element = pageOf(document.elementFromPoint(event.clientX - reach, event.clientY));
      if (element) show(element);
    };
    const onUp = () => {
      if (!drag.current) return;
      drag.current = null;
      setDragging(false);
      hideLater();
    };
    const onResize = () => {
      if (page.current && page.current.isConnected) setThumb(measure(page.current));
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerup', onUp);
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer.current);
      document.removeEventListener('scroll', onScroll, { capture: true });
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('resize', onResize);
    };
  }, [mouse]);

  if (!mouse || !thumb) return null;

  const onPointerDown = (event: React.PointerEvent) => {
    const element = page.current;
    if (!element) return;
    event.preventDefault();
    const track = element.clientHeight - 2 * edge;
    const travel = Math.max(1, track - thumb.height);
    drag.current = { y: event.clientY, scrollTop: element.scrollTop, ratio: (element.scrollHeight - element.clientHeight) / travel };
    setDragging(true);
    clearTimeout(timer.current);
  };

  const style: CSSProperties = {
    position: 'fixed',
    zIndex: 1000,
    top: thumb.top,
    right: thumb.right,
    height: thumb.height,
    width: hovered || dragging ? widthHovered : width,
    borderRadius: 999,
    backgroundColor: hovered || dragging ? colors.muted : colors.borderStrong,
    opacity: shown ? 1 : 0,
    pointerEvents: shown ? 'auto' : 'none',
    transition: reduce ? 'none' : `opacity ${motion.base}ms ease, width ${motion.fast}ms ease, background-color ${motion.fast}ms ease`,
    cursor: 'default',
    touchAction: 'none',
  };
  return (
    <div
      aria-hidden
      style={style}
      onPointerDown={onPointerDown}
      onPointerEnter={() => {
        setHovered(true);
        clearTimeout(timer.current);
      }}
      onPointerLeave={() => {
        setHovered(false);
        if (!dragging) {
          clearTimeout(timer.current);
          timer.current = setTimeout(() => setShown(false), linger);
        }
      }}
    />
  );
}
