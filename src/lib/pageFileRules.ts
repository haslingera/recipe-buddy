// What the photo page takes from a file picker, a drop or a paste: photos and PDFs, the same rules on every platform.
// Kept apart from the pickers so it can be tested.
import { maxPdfBytes } from './recipeImport/photoTypes';

/** A page on the photo page: a photo, or a PDF with its name (the tile shows it). */
export type ImportPage = { uri: string; pdf?: { name: string; size: number } };

/** A file as a picker or the browser describes it. */
export type ChosenFile = { name: string; type?: string | null; size?: number | null };

export const isPdfFile = ({ name, type }: ChosenFile) => type === 'application/pdf' || (!type && /\.pdf$/i.test(name));
const isImageFile = ({ name, type }: ChosenFile) => (type ? type.startsWith('image/') : /\.(jpe?g|png|heic|heif|webp|gif)$/i.test(name));

/**
 * Why a PDF was left out: `one` is over `maxPdfBytes` on its own, `together` would take the page's PDFs over it (they
 * are sent in one request, which the model takes up to about 20 MB).
 */
export type PdfTooBig = 'one' | 'together' | null;

/**
 * Which of the files can be pages, in order and at most `limit` of them (by their place in `files`, with whether each is
 * a PDF), and whether a PDF was left out for its size: all the PDFs on the page, `pdfBytes` of them already there, stay
 * within `maxPdfBytes`. Anything that is neither a photo nor a PDF is left out without a word: the pickers don't offer it.
 */
export function pagesFromChosen(files: ChosenFile[], limit: number, pdfBytes = 0): { kept: { index: number; pdf: boolean }[]; tooBig: PdfTooBig } {
  const kept: { index: number; pdf: boolean }[] = [];
  let tooBig: PdfTooBig = null;
  let used = pdfBytes;
  files.forEach((file, index) => {
    if (kept.length >= limit) return;
    if (isPdfFile(file)) {
      const size = file.size ?? 0;
      if (size > maxPdfBytes) tooBig = 'one';
      else if (used + size > maxPdfBytes) tooBig ??= 'together';
      else {
        used += size;
        kept.push({ index, pdf: true });
      }
    } else if (isImageFile(file)) kept.push({ index, pdf: false });
  });
  return { kept, tooBig };
}

/** The kept files as pages, each at the address `uriOf` gives it. */
export function toPages<T extends ChosenFile>(files: T[], limit: number, pdfBytes: number, uriOf: (file: T) => string): { pages: ImportPage[]; tooBig: PdfTooBig } {
  const { kept, tooBig } = pagesFromChosen(files, limit, pdfBytes);
  return {
    pages: kept.map(({ index, pdf }) => ({ uri: uriOf(files[index]), ...(pdf ? { pdf: { name: files[index].name, size: files[index].size ?? 0 } } : {}) })),
    tooBig,
  };
}
