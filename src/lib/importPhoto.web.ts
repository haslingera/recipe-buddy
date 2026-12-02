import { photoFromFile } from './photoPicker';

/**
 * The cover photo of an imported recipe, cropped to 4:3 and scaled like a picked one. It comes through our own server
 * (src/app/import-photo+api.ts), since a browser may not read an image from another site. Null if it can't be had:
 * the recipe then simply opens without a photo.
 */
export async function importPhoto(imageUrl: string): Promise<{ uri: string } | null> {
  try {
    const response = await fetch(`/import-photo?url=${encodeURIComponent(imageUrl)}`);
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) return null;
    return await photoFromFile(new File([blob], 'cover', { type: blob.type }));
  } catch {
    return null;
  }
}
