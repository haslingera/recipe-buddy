import { photoFromFile } from './photoPicker';

/** A stored cover photo's bytes, scaled down like a picked one. */
export async function shrinkPhoto(bytes: Uint8Array): Promise<Uint8Array> {
  const { uri } = await photoFromFile(new File([bytes as BlobPart], 'photo', { type: 'image/jpeg' }));
  try {
    return new Uint8Array(await (await fetch(uri)).arrayBuffer());
  } finally {
    URL.revokeObjectURL(uri);
  }
}
