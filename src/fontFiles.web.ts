// The same fonts as fontFiles.ts for browsers: compressed (WOFF2), and IBM Plex Sans in two parts, so a visit loads a
// third of the size. `fontFiles` has the Latin letters (with accents), numbers and signs and is loaded at the start;
// `moreFontFiles` has the rest (Greek, Cyrillic), which a browser loads by itself once a text needs it (WebStyles).
// Made by scripts/web-fonts.py; the licenses are beside the files.
/* eslint-disable @typescript-eslint/no-require-imports -- how Metro takes an asset */
import type { FontName } from './fontFiles';

export const fontFiles: Record<FontName, number> = {
  DMSans_600SemiBold: require('../assets/fonts/display-semibold.woff2'),
  IBMPlexSans_400Regular: require('../assets/fonts/body-regular.woff2'),
  IBMPlexSans_500Medium: require('../assets/fonts/body-medium.woff2'),
  IBMPlexSans_600SemiBold: require('../assets/fonts/body-semibold.woff2'),
};

export const moreFontFiles: Partial<Record<FontName, number>> = {
  IBMPlexSans_400Regular: require('../assets/fonts/body-regular-more.woff2'),
  IBMPlexSans_500Medium: require('../assets/fonts/body-medium-more.woff2'),
  IBMPlexSans_600SemiBold: require('../assets/fonts/body-semibold-more.woff2'),
};

/** The letters in `moreFontFiles`: phonetic, Greek and Cyrillic. */
export const moreFontRange = 'U+0250-02AF, U+0370-052F, U+1D00-1DFF, U+1F00-1FFF, U+2DE0-2DFF, U+A640-A69F';
