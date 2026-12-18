import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { Platform, type View } from 'react-native';

function hasFiles(event: DragEvent) {
  return Array.from(event.dataTransfer?.types ?? []).includes('Files');
}

const isImage = (file: File) => file.type.startsWith('image/');
const anyFile = () => true;

/** Lets image files be dropped on a view; see `useFileDrop`. */
export function useImageDrop(
  ref: RefObject<ComponentRef<typeof View> | null>,
  /** Gets the first image file, and all of them for a view that takes several. */
  onDrop: ((file: File, all: File[]) => void) | undefined,
): boolean {
  return useFileDrop(ref, onDrop, isImage);
}

/**
 * Lets files be dropped on a view (web only; does nothing on iOS and Android). Returns whether a file is being dragged
 * over the view. While it is mounted, a file dropped anywhere else on the page is ignored, because the browser would
 * otherwise leave the page to show it and lose what was typed.
 */
export function useFileDrop(
  ref: RefObject<ComponentRef<typeof View> | null>,
  /** Gets the first file it accepts, and all of them for a view that takes several. */
  onDrop: ((file: File, all: File[]) => void) | undefined,
  /** Which files it takes; any by default. */
  accept: (file: File) => boolean = anyFile,
): boolean {
  const [over, setOver] = useState(false);
  const latest = useRef({ onDrop, accept });
  useEffect(() => {
    latest.current = { onDrop, accept };
  });
  const enabled = Platform.OS === 'web' && onDrop !== undefined;

  useEffect(() => {
    if (!enabled) return;
    // On the web a View is a DOM element
    const element = ref.current as unknown as HTMLElement | null;
    if (!element) return;
    // dragenter and dragleave also fire for the children, so count them to know when the pointer really leaves
    let depth = 0;

    const onEnter = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth += 1;
      setOver(true);
    };
    const onLeave = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setOver(false);
    };
    const onOver = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      // Keep it from the page-wide handler below, which would refuse the drop
      event.stopPropagation();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    };
    const onDropHere = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      event.stopPropagation();
      depth = 0;
      setOver(false);
      const files = Array.from(event.dataTransfer?.files ?? []).filter(latest.current.accept);
      if (files.length) latest.current.onDrop?.(files[0], files);
    };
    // Anywhere else on the page: neither open the file nor offer to drop it
    const ignore = (event: DragEvent) => {
      if (!hasFiles(event)) return;
      event.preventDefault();
      if (event.type === 'dragover' && event.dataTransfer) event.dataTransfer.dropEffect = 'none';
    };

    element.addEventListener('dragenter', onEnter);
    element.addEventListener('dragleave', onLeave);
    element.addEventListener('dragover', onOver);
    element.addEventListener('drop', onDropHere);
    window.addEventListener('dragover', ignore);
    window.addEventListener('drop', ignore);
    return () => {
      element.removeEventListener('dragenter', onEnter);
      element.removeEventListener('dragleave', onLeave);
      element.removeEventListener('dragover', onOver);
      element.removeEventListener('drop', onDropHere);
      window.removeEventListener('dragover', ignore);
      window.removeEventListener('drop', ignore);
    };
  }, [enabled, ref]);

  return enabled && over;
}
