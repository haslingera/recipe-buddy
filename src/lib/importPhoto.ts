/**
 * The cover photo of an imported recipe, cropped to 4:3 like every cover photo. Not yet on iOS and Android: cropping a
 * downloaded image there needs a native image library (a new app build), so an imported recipe opens without a photo
 * and one can be added in the form. The web version is in importPhoto.web.ts.
 */
export async function importPhoto(_imageUrl: string): Promise<{ uri: string } | null> {
  return null;
}
