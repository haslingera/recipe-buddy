// This app's export: one zip with every recipe as JSON (`recipes.json`) and their photos in `photos/`. Plain, so anyone
// can open it, and read back exactly by the import (`read.ts`), on any device. Pure, and tested.
import { strToU8, zipSync, type Zippable } from 'fflate';

import type { Recipe } from '@/types/recipe';

import { exportFormat, exportIndex } from './read';

/** The export as zip bytes. `photos` holds each stored photo's bytes by its `imagePath`; a missing one is left out. */
export function exportArchive(recipes: Recipe[], photos: Map<string, Uint8Array>, exportedAt: string): Uint8Array {
  const files: Zippable = {};
  const list = recipes.map(({ imagePath, ...recipe }) => {
    const bytes = imagePath ? photos.get(imagePath) : undefined;
    // Older web photos have no ".jpg" in their name; in the file every photo has one
    const photo = imagePath && bytes ? `photos/${imagePath.replace(/\.jpe?g$/i, '')}.jpg` : null;
    // JPEG doesn't get any smaller in a zip, so it is only stored
    if (photo && bytes) files[photo] = [bytes, { level: 0 }];
    return { ...recipe, photo };
  });
  files[exportIndex] = strToU8(JSON.stringify({ format: exportFormat, version: 1, exportedAt, recipes: list }, null, 2));
  return zipSync(files);
}

/** "RecipeBuddy 2026-12-04.zip", by the device's own date. */
export function exportFileName(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `RecipeBuddy ${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}.zip`;
}
