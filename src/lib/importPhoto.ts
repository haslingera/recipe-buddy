import { sessionHeaders } from './account';
import { cropCover } from './pagePhotos';

/**
 * The cover photo of an imported recipe, cropped to 4:3 from its middle and scaled like a picked one. It comes through
 * our own server (src/app/import-photo+api.ts, which only passes on images of a limited size) and is cropped with
 * expo-image-manipulator, which reads it as a data URI. Null if it can't be had: the recipe then simply opens without a
 * photo. The web version is in importPhoto.web.ts.
 */
export async function importPhoto(imageUrl: string): Promise<{ uri: string } | null> {
  try {
    const response = await fetch(`/import-photo?url=${encodeURIComponent(imageUrl)}`, { headers: await sessionHeaders() });
    if (!response.ok) {
      console.warn(`Import photo failed: ${imageUrl} gave ${response.status}`);
      return null;
    }
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) return null;
    return await cropCover(await dataUri(blob), { top: 0, left: 0, bottom: 1, right: 1 });
  } catch (error) {
    console.warn(`Import photo failed: ${imageUrl}: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}

function dataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => (typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('No image data')));
    reader.onerror = () => reject(reader.error ?? new Error('The image could not be read'));
    reader.readAsDataURL(blob);
  });
}
