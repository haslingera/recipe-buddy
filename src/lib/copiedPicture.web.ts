// The web pastes pictures with the keyboard (usePastedImages in the kit); reading the clipboard from a button would
// make the browser ask for permission, so the photo sheets offer no paste row here. See copiedPicture.ts.

export async function hasCopiedPicture(): Promise<boolean> {
  return false;
}

export const pastesWithSystemButton = false;

export async function readCopiedPicture(): Promise<string | null> {
  return null;
}

export async function pagePhotoFromPasted(_data: string): Promise<{ uri: string }> {
  throw new Error('Pasting from a row only happens on iOS and Android');
}

export async function coverFromPasted(_data: string): Promise<{ uri: string }> {
  throw new Error('Pasting from a row only happens on iOS and Android');
}
