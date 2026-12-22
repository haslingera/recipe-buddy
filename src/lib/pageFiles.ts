// Files for the photo page on iOS and Android: the system's document picker, showing only PDFs and images (an image
// from Files becomes a photo page). The web version is pageFiles.web.ts.
import * as DocumentPicker from 'expo-document-picker';
import { File as StoredFile } from 'expo-file-system';

import { toPages, type ImportPage, type PdfTooBig } from './pageFileRules';

export type PickedPages = { pages: ImportPage[]; tooBig: PdfTooBig } | 'cancelled';

/** The picker for photos and PDFs; `pdfBytes` of PDFs are on the page already. */
export async function pickPageFiles(limit: number, pdfBytes = 0): Promise<PickedPages> {
  const result = await DocumentPicker.getDocumentAsync({ type: ['application/pdf', 'image/*'], multiple: limit > 1, copyToCacheDirectory: true });
  if (result.canceled || result.assets.length === 0) return 'cancelled';
  return toPages(
    // Some Android providers (Drive, file managers) give no size: the copy in the cache has it
    result.assets.map((asset) => ({ uri: asset.uri, name: asset.name, type: asset.mimeType, size: asset.size ?? new StoredFile(asset.uri).size })),
    limit,
    pdfBytes,
    (asset) => asset.uri,
  );
}

/** Files are only dropped or pasted in a browser; this exists so both versions share one interface. */
export function pagesFromFiles(_files: File[], _limit: number, _pdfBytes = 0): { pages: ImportPage[]; tooBig: PdfTooBig } {
  return { pages: [], tooBig: null };
}

/** A PDF's bytes as base64, to send whole. */
export function encodePdf(uri: string): Promise<string> {
  return new StoredFile(uri).base64();
}
