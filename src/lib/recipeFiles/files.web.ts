// Files in and out of the app in the browser: the file picker or a dropped file for an import, a download for an
// export. The iOS and Android version is files.ts.
import { photoFromFile } from '../photoPicker';

export type PickedFile = { name: string; bytes: Uint8Array };

/** Opens the browser's file picker. Must be called straight from a tap, or the browser blocks it. */
export function pickRecipeFile(): Promise<PickedFile | 'cancelled'> {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    // No list of types: other apps' exports have endings of their own, and a phone would grey them out
    input.onchange = () => {
      const file = input.files?.[0];
      if (file) readDroppedFile(file).then(resolve, reject);
      else resolve('cancelled');
    };
    input.oncancel = () => resolve('cancelled');
    input.click();
  });
}

export async function readDroppedFile(file: File): Promise<PickedFile> {
  return { name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) };
}

/** Downloads the export. */
export async function saveExport(name: string, bytes: Uint8Array): Promise<'saved' | 'shared'> {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/zip' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // The download has started by then
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'saved';
}

/** A photo from a file as a 4:3 cover, cropped from its middle like a picked one. Null if it isn't a picture. */
export async function coverFromBytes(bytes: Uint8Array): Promise<{ uri: string } | null> {
  try {
    return await photoFromFile(new File([bytes as BlobPart], 'photo'));
  } catch {
    return null;
  }
}

/** Done with a cover from `coverFromBytes` once it is stored. */
export function releaseCover(cover: { uri: string }) {
  URL.revokeObjectURL(cover.uri);
}
