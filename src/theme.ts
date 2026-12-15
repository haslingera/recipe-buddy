import { PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display';
import { SourceSans3_400Regular, SourceSans3_500Medium, SourceSans3_600SemiBold } from '@expo-google-fonts/source-sans-3';
import type { TextStyle, ViewStyle } from 'react-native';

// Design direction A (warm, earthy). Every color, size and font of the app comes from this file.
// The component catalog (/dev/components) shows all of it.

export const colors = {
  background: '#F5EDE0',
  surface: '#FBF6EC',
  track: '#E9DCC6',
  text: '#2A1D16',
  muted: '#6B5645',
  border: '#E4D5BE',
  borderStrong: '#CDB99B',
  // The same beige a little darker while hovered and pressed, for a switch that is off
  borderStrongHover: '#C2AC8B',
  borderStrongPressed: '#B49D7A',
  accent: '#B23F25',
  onAccent: '#F5EDE0',
  green: '#3E5A3B',
  // The same green darker while hovered and pressed, for a switch that is on
  greenHover: '#344D32',
  greenPressed: '#2B4029',
  mustard: '#E3A93C',
  mustardHover: '#D49A2E',
  mustardPressed: '#C48B26',
  peach: '#EBC3A8',
  // A field the import filled in: a mustard frame on a faint mustard wash
  filledWash: '#FBF0D9',
  // A translucent mustard wash, for the circle of a note about something filled in
  mustardWash: 'rgba(227, 169, 60, 0.28)',
  // Interaction states. Hover only shows with a mouse on the web; pressed shows everywhere.
  accentHover: '#9E3720',
  accentPressed: '#88301C',
  // Translucent fills, so they work on both background and surface
  // Hover is a darker beige, pressed a darker one still. Nothing gets lighter.
  hoverFill: '#F1E8D6',
  pressedFill: '#EADFCB',
  // Light washes on the accent, for the buttons of a timer that is up (`Button inverse`), darker while hovered and pressed
  onAccentWash: 'rgba(245, 237, 224, 0.16)',
  onAccentWashHover: 'rgba(245, 237, 224, 0.24)',
  onAccentWashPressed: 'rgba(245, 237, 224, 0.32)',
  // A translucent accent wash, for the circle of an add button
  accentWash: 'rgba(178, 63, 37, 0.16)',
  // Dims the page behind a sheet
  scrim: 'rgba(42, 29, 22, 0.4)',
};

/** Loaded once in the root layout. The keys are the names used as fontFamily. */
export const fontFiles = {
  PlayfairDisplay_600SemiBold,
  SourceSans3_400Regular,
  SourceSans3_500Medium,
  SourceSans3_600SemiBold,
};

// Each weight is its own family, so never combine these with fontWeight (Android would fake the weight)
export const fonts = {
  display: 'PlayfairDisplay_600SemiBold',
  body: 'SourceSans3_400Regular',
  bodyMedium: 'SourceSans3_500Medium',
  bodySemiBold: 'SourceSans3_600SemiBold',
} satisfies Record<string, keyof typeof fontFiles>;

export const textStyles = {
  title: { fontFamily: fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.5, color: colors.text },
  heading: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, color: colors.text },
  /** A small sans heading, for a block's title where a serif one would compete with the page title (an empty state). */
  subheading: { fontFamily: fonts.bodySemiBold, fontSize: 19, lineHeight: 25, color: colors.text },
  // The title in the navigation bar, as the stack's own bar sets it (src/app/_layout.tsx)
  barTitle: { fontFamily: fonts.display, fontSize: 20, lineHeight: 26, color: colors.text },
  cardTitle: { fontFamily: fonts.display, fontSize: 19, lineHeight: 24, color: colors.text },
  eyebrow: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 1.7,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 23, color: colors.text },
  bodyStrong: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 23, color: colors.text },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 19, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 19, color: colors.muted },
  // Cooking mode: a step and its label are read from a distance; the large ones are for windows from 900px
  cookStep: { fontFamily: fonts.body, fontSize: 24, lineHeight: 33, color: colors.text },
  cookStepLarge: { fontFamily: fonts.body, fontSize: 28, lineHeight: 39, color: colors.text },
  cookLabel: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 22, color: colors.muted },
  cookLabelLarge: { fontFamily: fonts.bodySemiBold, fontSize: 19, lineHeight: 24, color: colors.muted },
  // What a step uses, listed under it while cooking: smaller than the step, so the step stays the main thing
  cookTake: { fontFamily: fonts.body, fontSize: 17, lineHeight: 24, color: colors.text },
  cookTakeLarge: { fontFamily: fonts.body, fontSize: 19, lineHeight: 27, color: colors.text },
  error: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 21, color: colors.accent },
} satisfies Record<string, TextStyle>;

export type TextVariant = keyof typeof textStyles;

export const spacing = {
  xs: 4,
  s: 8,
  m: 12,
  l: 16,
  xl: 24,
  xxl: 32,
};

/** The space between a field and its label, or the message under it; also between a label and its hint. */
export const labelGap = 6;

/** Space at the sides of every page, and the line the header icon, headings and fields line up on. */
export const pagePadding = 20;

/** Narrower than this window (a phone), a page's title is in the navigation bar; from here it is large in the content. */
export const compactBelow = 640;

/**
 * The space between the navigation bar and the page's first line. On a phone it is tight where the title is in the
 * content under the bar (`titleInContent`, e.g. the recipe page) and a little more where the bar holds the title;
 * a tablet and a desktop window have room to breathe.
 */
export function pageTopPadding(windowWidth: number, titleInContent = false): number {
  if (windowWidth >= 900) return 24;
  if (windowWidth >= compactBelow) return 16;
  return titleInContent ? 4 : 12;
}

/** The space between a page's title and what follows it, with the same width steps. */
export function titleGap(windowWidth: number): number {
  return windowWidth >= compactBelow ? spacing.l : spacing.m;
}

/** Widest a page's content gets, the same on every page, so nothing shifts from one page to the next. */
export const pageWidth = 960;

/**
 * The floating tab bar and the add button. On a phone the bar spans the window, `side` in from its edges, with the add
 * button above it; from 640px it is only as wide as its tabs, starts on the content's left edge and has the add button
 * beside it.
 */
export const floating = {
  /** Height of the bar on a phone (icon above its label) and from 640px (label beside the icon), as it is at the top of a page. */
  barHeight: 62,
  barHeightWide: 56,
  /** Height of a tab inside the bar, as it is at the top of a page and condensed while scrolling down. */
  tabHeight: 51,
  tabHeightWide: 44,
  tabHeightCondensed: 35,
  /** Room above and below the tabs inside the bar. */
  barPadding: 5,
  /** Height of a phone's add button, which sits above the bar. */
  actionHeight: 40,
  /** Room between the bar and the page's add button (above it on a phone, beside it from 640px). */
  gap: 10,
  /** Height of the row of timer chips above the bar. */
  chipHeight: 38,
  /**
   * Room between the bar and a toast that rises above it. (On a phone the bar's sides are the page's own, `pagePadding`,
   * so it lines up with what the page shows.)
   */
  toastGap: 12,
  /** Room below the bar everywhere (plus the safe area). */
  bottom: 14,
  /**
   * The one gap between the things at the bottom of a page with a `DockedLine`: the tab bar, the line, the chips over it,
   * an Undo over those, and the page's last row (from its mark).
   */
  lineGap: 6,
  keyboardGap: 8,
  /** Width of a docked line from 640px (on a phone it spans the window as the bar does). */
  lineWidth: 520,
};

/** Height of every input and button, so they line up wherever they sit next to or below each other. */
export const controlHeight = 48;

/**
 * The roomy title of a tab's own page on a phone (`RoomyTitle`, docs/design/layout.md): a room above the list, the title
 * standing at its foot on the list's sheet, folding into a bar once the room has scrolled away.
 */
export const roomyTitle = {
  /** The room from the screen's top to the sheet: this share of the window's height, read once as the page opens… */
  share: 0.38,
  /** …but at least this… */
  min: 240,
  /** …and at most this, so it doesn't grow on a tall screen. */
  max: 380,
  /** In a window lower than this (a phone on its side, split screen) there is no room: the page starts folded. */
  minWindow: 580,
  /** From the large title's foot to the sheet's top edge. */
  gap: 24,
  /** The bar the title folds into, under the status bar. */
  bar: 52,
  /** The scroll over which the title folds: it starts this far before the title reaches the bar. */
  fold: 48,
  /** The title's size in that bar. */
  smallTitle: 20,
  /** From the sheet's top edge to its first row. */
  sheetPad: 20,
};

export const radius = {
  small: 12,
  medium: 20,
  large: 28,
  pill: 999,
};

export const shadow = {
  raised: {
    shadowColor: colors.text,
    shadowOpacity: 0.16,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  /** The tab bar, floating over the page: soft and wide, so it lifts off without a hard edge. */
  floatingBar: {
    shadowColor: colors.text,
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  /** A panel docked at the bottom of the window (the grocery list's composer): its shadow falls upwards, onto the page. */
  sheet: {
    shadowColor: colors.text,
    shadowOpacity: 0.14,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 12,
  },
  /** A timer's chip above the tab bar: a small dark pill lifted off the page. */
  chip: {
    shadowColor: colors.text,
    shadowOpacity: 0.22,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  /** The floating add button: just enough to sit above the page, quieter than the bar it floats over. */
  floatingAction: {
    shadowColor: colors.text,
    shadowOpacity: 0.1,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 3,
  },
  /** The knob of a switch: a hairline of depth, no more. */
  thumb: {
    shadowColor: colors.text,
    shadowOpacity: 0.25,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
} satisfies Record<string, ViewStyle>;

/** Opacity of disabled controls. */
export const disabledOpacity = 0.5;

/** Every cover photo has this ratio (width / height), wherever it is shown. */
export const photoAspectRatio = 4 / 3;

/** Height of the cover photo field in a form on a narrow window. It is a low banner, so the photo shown there is cropped to fit. */
export const photoBannerHeight = 128;

/** Durations of animations in milliseconds, so everything moves at the same pace. */
export const motion = {
  /** The tab bar and the add button condensing, and leaving a page that has none: quick, they follow the scrolling thumb. */
  dock: 140,
  /** Something going away, which nobody should wait for. */
  quick: 90,
  /** Something going back to how it was, a little quicker than it arrived (ticking off, then undoing it). */
  back: 200,
  /** A switch's thumb: quick enough to feel like it follows the finger. */
  snap: 120,
  /** Small state changes. */
  fast: 150,
  /** Things appearing: content, sheets, images. */
  base: 250,
  /** A sheet or a card over the page coming in (going out takes `back`). */
  sheet: 320,
  slow: 400,
  /** How long a button waits before showing its spinner: a quick save closes before then instead of flashing one. */
  busyDelay: 300,
  /** How long a toast stays: long enough to read a title and a line under it without hurrying. */
  toast: 4000,
};

/** The tallest a recipe's cover photo gets where it spans the page, so it never pushes the recipe out of sight. */
export const coverMaxHeight = 280;
