import * as ImagePicker from 'expo-image-picker';

import { scaleCover } from './shrinkPhoto';

export type PhotoSource = 'camera' | 'library';
/** A file cropped to 4:3, or why there is none: the person backed out, or did not allow access. */
export type PickResult = { uri: string } | 'cancelled' | 'denied';

/** Whether "take a photo" is offered. Always on iOS and Android. */
export const canTakePhoto = true;

// The system editor crops to 4:3 itself, so what comes back already has the cover photo's shape.
// Not compressed yet: scaleCover does that once, with the scaling
const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], allowsEditing: true, aspect: [4, 3], quality: 1 };

/** Takes or chooses a photo: cropped to 4:3 by the person, at most 1600px wide, as a JPEG. */
export async function pickPhoto(source: PhotoSource): Promise<PickResult> {
  let result: ImagePicker.ImagePickerResult;
  if (source === 'camera') {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) return 'denied';
    result = await ImagePicker.launchCameraAsync(options);
  } else {
    // Choosing from the library goes through the system picker and needs no permission
    result = await ImagePicker.launchImageLibraryAsync(options);
  }
  return result.canceled ? 'cancelled' : scaleCover(result.assets[0].uri);
}

/** Files are only dropped in a browser; this exists so both versions share one interface. */
export async function photoFromFile(_file: File): Promise<{ uri: string }> {
  throw new Error('Dropping files only works on the web');
}
