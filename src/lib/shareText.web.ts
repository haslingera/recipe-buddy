// Hands text to another app: the browser's share sheet on a touch device that has one, otherwise the text is copied to
// the clipboard. A computer's share sheet (Safari on a Mac) offers little for a list and previews it oddly.
export type ShareOutcome = 'shared' | 'copied' | 'cancelled';

export async function shareText({ title, text, sheet = true }: { title: string; text: string; sheet?: boolean }): Promise<ShareOutcome> {
  const data = { title, text };
  if (sheet && typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (error) {
      // Closing the sheet is not an error; anything else (sharing not allowed here) falls back to copying
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return 'copied';
  } catch {
    return 'cancelled';
  }
}
