import { Asset } from 'expo-asset';

import curry from '../../assets/samples/curry.jpg';

/** The bundled photo of the sample recipe that has one, as a file the repository can store like a picked photo. */
export async function samplePhoto(): Promise<{ uri: string }> {
  // On iOS and Android this puts the bundled image into a real file; on the web its address is enough
  const asset = await Asset.fromModule(curry).downloadAsync();
  return { uri: asset.localUri ?? asset.uri };
}
