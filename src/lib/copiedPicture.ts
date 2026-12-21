// A picture the person copied, for the photo sheets (docs/features/import.md and cover-photos.md, "Pasting a picture").
// iOS and Android say whether a picture is copied without showing anything to the person; the picture itself comes
// from iOS's own Paste button (iOS 16 and later) or, on Android and older iOS, from reading the clipboard when the row
// is pressed. The web pastes with the keyboard instead (usePastedImages), so copiedPicture.web.ts offers nothing here.
import * as Clipboard from 'expo-clipboard';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';

import { cropCover } from './pagePhotos';

/** Whether a picture is copied right now. Asks the system only whether there is one, so nothing is shown to the person. */
export async function hasCopiedPicture(): Promise<boolean> {
  try {
    return await Clipboard.hasImageAsync();
  } catch {
    return false;
  }
}

/** iOS 16 and later hand the picture over through Apple's own Paste button, without asking "Allow Paste?". */
export const pastesWithSystemButton = Platform.OS === 'ios' && Clipboard.isPasteButtonAvailable;

/** The copied picture as a JPEG data address, or null when there is none any more. */
export async function readCopiedPicture(): Promise<string | null> {
  const image = await Clipboard.getImageAsync({ format: 'jpeg', jpegQuality: 0.9 });
  return image?.data ?? null;
}

/** A pasted picture as a photo to read: saved as it is, as a file, like a picked one. */
export async function pagePhotoFromPasted(data: string): Promise<{ uri: string }> {
  const saved = await (await ImageManipulator.manipulate(data).renderAsync()).saveAsync({ format: SaveFormat.JPEG, compress: 0.9 });
  return { uri: saved.uri };
}

/** A pasted picture as a cover photo: 4:3 from its middle, at most 1600px wide, as a dropped one is on the web. */
export async function coverFromPasted(data: string): Promise<{ uri: string }> {
  const cover = await cropCover(data, { top: 0, left: 0, bottom: 1, right: 1 });
  if (!cover) throw new Error('The picture could not be cropped');
  return cover;
}
