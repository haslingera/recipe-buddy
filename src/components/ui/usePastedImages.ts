/** Pasting pictures with the keyboard is a browser's; see usePastedImages.web.ts. Nothing happens on iOS and Android. */
export function usePastedImages(_onImages: (files: File[]) => void, _enabled: boolean, _accept?: (file: File) => boolean) {}

/** The keycap for pasting; none on iOS and Android, where there is no keyboard to paste with. */
export function usePasteShortcut(_ctrlLabel: string): string | undefined {
  return undefined;
}
