// Hands text to another app: the browser's share sheet where it has one (phones, and some computers), otherwise the
// text is copied to the clipboard.
export type ShareOutcome = 'shared' | 'copied' | 'cancelled';

export async function shareText({ title, text }: { title: string; text: string }): Promise<ShareOutcome> {
  const data = { title, text };
  if (typeof navigator.share === 'function' && (!navigator.canShare || navigator.canShare(data))) {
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
