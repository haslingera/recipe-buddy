// Files for the photo page in the browser: its file picker, a drop or a paste, taking photos and PDFs. The native
// version is pageFiles.ts.
import { toPages, type ImportPage, type PdfTooBig } from './pageFileRules';

export type PickedPages = { pages: ImportPage[]; tooBig: PdfTooBig } | 'cancelled';

/** Opens the browser's file picker for photos and PDFs. Must be called straight from a tap, or the browser blocks it. */
export function pickPageFiles(limit: number, pdfBytes = 0): Promise<PickedPages> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,application/pdf';
    input.multiple = limit > 1;
    input.onchange = () => {
      const files = Array.from(input.files ?? []);
      resolve(files.length ? pagesFromFiles(files, limit, pdfBytes) : 'cancelled');
    };
    input.oncancel = () => resolve('cancelled');
    input.click();
  });
}

/** Picked, dropped or pasted files as pages: photos and PDFs, at blob addresses. */
export function pagesFromFiles(files: File[], limit: number, pdfBytes = 0): { pages: ImportPage[]; tooBig: PdfTooBig } {
  return toPages(files, limit, pdfBytes, (file) => URL.createObjectURL(file));
}

/** A PDF's bytes as base64, to send whole. */
export async function encodePdf(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
  return dataUrl.slice(dataUrl.indexOf(',') + 1);
}
