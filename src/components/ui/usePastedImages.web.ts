import { useEffect, useRef } from 'react';

import { useHasTouch } from './interaction';

const isImage = (file: File) => file.type.startsWith('image/');

/**
 * Takes pictures pasted with the keyboard (⌘V, Ctrl+V) anywhere on the page while `enabled`: a screenshot, an image
 * copied from a web page, image files copied in Finder or Explorer. A paste is only taken when it holds image files and
 * either no text or the cursor isn't in a text field, so a link or text pasted into a field stays an ordinary paste.
 * Files that aren't images are left out, or those `accept` turns down (the photo page also takes PDFs). Turn it off while
 * a sheet is open, the page is busy, or it isn't the page in front.
 */
export function usePastedImages(onImages: (files: File[]) => void, enabled: boolean, accept: (file: File) => boolean = isImage) {
  const latest = useRef({ onImages, accept });
  useEffect(() => {
    latest.current = { onImages, accept };
  });

  useEffect(() => {
    if (!enabled) return;
    const onPaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented || !event.clipboardData) return;
      const images = Array.from(event.clipboardData.files).filter(latest.current.accept);
      if (images.length === 0) return;
      const target = document.activeElement as HTMLElement | null;
      const typing = target !== null && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (typing && event.clipboardData.getData('text/plain').trim() !== '') return;
      event.preventDefault();
      latest.current.onImages(images);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [enabled]);
}

/**
 * The keycap for pasting, shown where pictures go: ⌘V on a Mac, otherwise `ctrlLabel` ("Ctrl+V", German "Strg+V").
 * None without a real keyboard (`useHasTouch`), like the kit's other keycaps.
 */
export function usePasteShortcut(ctrlLabel: string): string | undefined {
  const hasTouch = useHasTouch();
  if (hasTouch) return undefined;
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘V' : ctrlLabel;
}
