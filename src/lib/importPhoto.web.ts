import { sessionHeaders } from './account';
import { photoFromFile } from './photoPicker';

/**
 * The cover photo of an imported recipe, cropped to 4:3 and scaled like a picked one. It comes through our own server
 * (src/app/import-photo+api.ts), since a browser may not read an image from another site. Null if it can't be had:
 * the recipe then simply opens without a photo.
 */
export async function importPhoto(imageUrl: string): Promise<{ uri: string } | null> {
  try {
    const response = await fetch(`/import-photo?url=${encodeURIComponent(imageUrl)}`, { headers: await sessionHeaders() });
    if (!response.ok) {
      // For whoever looks into it in the browser's console
      console.warn(`Import photo failed: ${imageUrl} gave ${response.status}: ${(await response.text()).slice(0, 200)}`);
      return null;
    }
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) return null;
    return await photoFromFile(new File([blob], 'cover', { type: blob.type }));
  } catch (error) {
    console.warn(`Import photo failed: ${imageUrl}: ${error instanceof Error ? error.message : String(error)}`);
    return null;
  }
}
