import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import type { TextStyle, ViewStyle } from 'react-native';

import type { FontName } from './fontFiles';

// Eucalyptus, blueberry and honey on silver white (chosen in the look playground, December 2026). Every color, size and
// font of the app comes from this file. The component catalog (/dev/components) shows all of it.
// The keys keep their old names (`green`, `mustard`) so the components need no change: `green` is now blueberry, the
// color of selection and done; `mustard` is honey, the color of information from the app.

export const colors = {
  /** The page: the sheet every page is drawn on, with round top corners, and what scrolls behind the tabs. */
  background: '#F3F4F2',
  /** Around the sheet: under the status bar, the title's band and the page bars, and what introduces a recipe. */
  frame: '#E2E5E0',
  surface: '#FFFFFF',
  track: '#ECEFEB',
  text: '#1F2322',
  muted: '#5F6664',
  border: '#E3E6E2',
  borderStrong: '#C3C9C2',
  // The same grey a little darker while hovered and pressed, for a switch that is off
  borderStrongHover: '#B9BFB8',
  borderStrongPressed: '#B0B5AF',
  // Eucalyptus: interaction
  accent: '#5A716C',
  onAccent: '#FFFFFF',
  // Cherry: destructive actions (Delete) and errors, a red that sits with the blueberry
  danger: '#B23A48',
  dangerHover: '#A0343F',
  dangerPressed: '#8E2E39',
  // Blueberry: selection and done
  green: '#5873B0',
  // The same blueberry darker while hovered and pressed, for a switch that is on
  greenHover: '#4A6194',
  greenPressed: '#3D4F79',
  // A light blueberry, behind the icon of a button that is on (the search's filter button while filters are on)
  greenWash: '#DEE4F0',
  greenWashHover: '#D1D9EA',
  greenWashPressed: '#C5CFE4',
  // Honey: the star rating, the grocery count, the timer ring, and the app's drawings
  mustard: '#DFA73A',
  mustardHover: '#D09C36',
  mustardPressed: '#C09032',
  peach: '#F3E2C2',
  // Paprika: only in the app's own drawings (src/components/ui/drawings.tsx), never on something to press, a tick or an error
  paprika: '#E0714B',
  // Plum: only what RecipeBuddy filled in, changed or estimated itself (a field's dashed frame, its word, the hat on the
  // note about it), never a status. The frame is darker under the pointer, on a faint plum wash
  filled: '#74508A',
  filledHover: '#573A69',
  filledWash: '#F7F2F9',
  // Interaction states. Hover only shows with a mouse on the web; pressed shows everywhere.
  accentHover: '#516661',
  accentPressed: '#485A56',
  // Hover is a darker grey, pressed a darker one still. Nothing gets lighter.
  hoverFill: '#EFF0EE',
  pressedFill: '#ECEDEB',
  // A quiet chip held (a recipe's tag): its own grey a step darker, as the page's pressed fill is the chip's grey
  trackPressed: '#DEE2DD',
  // On a white card on the sheet (`ListGroup`): halfway to the sheet's colour, so a hovered card stays lighter than the
  // sheet and its edge stays clear. Pressed is the page's hover
  cardHoverFill: '#F8F9F7',
  // Light washes on the accent, for the buttons of a timer that is up (`Button inverse`), darker while hovered and pressed
  onAccentWash: 'rgba(255, 255, 255, 0.16)',
  onAccentWashHover: 'rgba(255, 255, 255, 0.24)',
  onAccentWashPressed: 'rgba(255, 255, 255, 0.32)',
  // A translucent accent wash, for the circle of an add button
  accentWash: 'rgba(90, 113, 108, 0.16)',
  // A step darker, while the selected tab's pill is hovered or pressed (pressing it goes back to the tab's start)
  accentWashActive: 'rgba(90, 113, 108, 0.24)',
  // Both washes as they look on the page, solid: the gap around the count on the selected tab's icon
  accentWashSolid: '#DBDFDD',
  accentWashActiveSolid: '#CED5D2',
  // Dims the page behind a sheet
  scrim: 'rgba(31, 35, 34, 0.4)',
};

// Each weight is its own family, so never combine these with fontWeight (Android would fake the weight)
export const fonts = {
  display: 'DMSans_600SemiBold',
  body: 'IBMPlexSans_400Regular',
  // Button labels: at 600 a filled button reads too heavy, so buttons take the 500
  bodyMedium: 'IBMPlexSans_500Medium',
  bodySemiBold: 'IBMPlexSans_600SemiBold',
} satisfies Record<string, FontName>;

export const textStyles = {
  title: { fontFamily: fonts.display, fontSize: 33, lineHeight: 40, letterSpacing: -0.5, color: colors.text },
  heading: { fontFamily: fonts.display, fontSize: 23, lineHeight: 32, color: colors.text },
  /** A small sans heading, for a block's title where a serif one would compete with the page title (an empty state). */
  subheading: { fontFamily: fonts.bodySemiBold, fontSize: 19, lineHeight: 26, color: colors.text },
  // The title in the navigation bar, as the stack's own bar sets it (src/app/_layout.tsx)
  barTitle: { fontFamily: fonts.display, fontSize: 19, lineHeight: 27, color: colors.text },
  cardTitle: { fontFamily: fonts.display, fontSize: 18, lineHeight: 25, color: colors.text },
  /** The quiet title over a group of rows (the settings, the credits). In normal case, like every other heading. */
  groupTitle: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20, color: colors.muted },
  body: { fontFamily: fonts.body, fontSize: 16, lineHeight: 24, color: colors.text },
  bodyStrong: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 24, color: colors.text },
  label: { fontFamily: fonts.bodySemiBold, fontSize: 14, lineHeight: 20, color: colors.text },
  hint: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20, color: colors.muted },
  /** A small number in a pill, e.g. the rating on a row's picture. Without Android's font padding, so it sits in the middle. */
  badge: { fontFamily: fonts.bodySemiBold, fontSize: 12, lineHeight: 18, color: colors.muted, includeFontPadding: false },
  // Cooking mode: a step and its label are read from a distance; the large ones are for windows from 900px
  cookStep: { fontFamily: fonts.body, fontSize: 24, lineHeight: 35, color: colors.text },
  cookStepLarge: { fontFamily: fonts.body, fontSize: 28, lineHeight: 41, color: colors.text },
  cookLabel: { fontFamily: fonts.bodySemiBold, fontSize: 17, lineHeight: 23, color: colors.muted },
  cookLabelLarge: { fontFamily: fonts.bodySemiBold, fontSize: 19, lineHeight: 25, color: colors.muted },
  // What a step uses, listed under it while cooking: smaller than the step, so the step stays the main thing
  cookTake: { fontFamily: fonts.body, fontSize: 17, lineHeight: 25, color: colors.text },
  cookTakeLarge: { fontFamily: fonts.body, fontSize: 19, lineHeight: 28, color: colors.text },
  error: { fontFamily: fonts.bodySemiBold, fontSize: 15, lineHeight: 22, color: colors.danger },
} satisfies Record<string, TextStyle>;

/**
 * The recipe's title in the browser extension's popup: `cardTitle`, a step lighter. Only the extension has this weight:
 * /dev/extension loads it, where the extension's build copies it from, and the app itself doesn't.
 */
export const extensionFontFiles = { DMSans_500Medium };
export const popupTitle = { fontFamily: 'DMSans_500Medium' satisfies keyof typeof extensionFontFiles, lineHeight: 24 };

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
export const pageWidth = 1120;
/** Widest the content itself gets, inside its side room: `pageWidth` less a phone's `pagePadding` on each side. */
export const contentWidth = pageWidth - 2 * pagePadding;

/**
 * The room at a page's sides: `pagePadding` on a phone, more from 640px (a tablet, a computer), where a page has room
 * to breathe. The content is never wider than `contentWidth`, so on a wide window the room is larger still.
 */
export function pageSide(windowWidth: number): number {
  return windowWidth >= compactBelow ? spacing.xxl : pagePadding;
}

/**
 * The room between the sheet's top edge and a tab page's first block: 12 on a phone, the page's side room from 640px, so
 * the content is as far from the sheet's edge above as at its sides.
 */
export function sheetTopRoom(windowWidth: number): number {
  return windowWidth >= compactBelow ? pageSide(windowWidth) : spacing.m;
}

/** How far in from the window's left (and right) a page's content starts: the line headings, fields and bars meet on. */
export function contentEdge(windowWidth: number): number {
  return Math.max((windowWidth - contentWidth) / 2, pageSide(windowWidth));
}

/**
 * The tab bar and what floats above it. The bar is a flat row of icon tabs centered at the bottom of the window, on the
 * page itself (no paper of its own), on a solid band in the page's color. On a phone the add button (a cookbook's)
 * spans the window above it, `pagePadding` in from its edges; from 640px the add button sits at the top of the page.
 */
export const floating = {
  /** Height of the row of tabs, at every width. */
  barHeight: 46,
  /** Each tab: as wide as this, as tall as the row, `tabGap` apart (closer in a window too narrow for it, `TabBar`). */
  tabWidth: 64,
  tabGap: 12,
  /** Room between the tabs and what floats above them: the add button, a docked line, the timer chips. */
  gap: 20,
  /**
   * The fade on top of the band behind the tabs: it starts right at the top edge of the tabs, or of what floats over them
   * (a docked line, the add button, the timer chips), and the page scrolling on behind fades out over this height. Much
   * taller reads as a haze over the rows (64 did).
   */
  fade: 24,
  /** Height of the row of timer chips above the bar. */
  chipHeight: 38,
  /**
   * Room between the things stacked over the tabs: a toast, the timer chips, the add button. (On a phone the bar's sides are the page's own, `pagePadding`,
   * so it lines up with what the page shows.)
   */
  toastGap: 16,
  /** Room below the bar, the same as `gap` above it: to the window's bottom, or to the system's bar there (`systemBar`). */
  bottom: 20,
  /**
   * How far up from the window's bottom the line of a phone's gesture bar reaches (Android's, and iOS's a little higher).
   * The safe area goes on above it, which would leave more room below the tabs than above them.
   */
  gestureBar: 10,
  gestureBarIOS: 13,
  /**
   * The one gap between the things docked above the tabs (`DockedLine`): the line, the chips over it, an Undo over those,
   * and the page's last row (from its mark). Between the tabs and the line is `gap`.
   */
  lineGap: 6,
  keyboardGap: 8,
  /** Width of a docked line from 640px (on a phone it spans the window less its sides). */
  lineWidth: 520,
};

/** Height of every input and button, so they line up wherever they sit next to or below each other. */
export const controlHeight = 48;

/**
 * The back-to line at the top of a page deeper than a tab (`BackLine` in `Screen header`): where back leads, and once
 * the page's title has gone under it, the page's name. Measured under the safe area. See docs/design/layout.md.
 */
export const backLine = {
  /**
   * Its row, as tall as a step can be pressed, in the middle of the bar (the tab pages', 60 / 76), so a step's
   * pressed fill has as much room above as below: on a phone this far down…
   */
  top: 8,
  /** …and from 640px. */
  wideTop: 16,
  row: 44,
  /** From this width the whole way there, each step a link (a breadcrumb); below it the page one up. */
  trailFrom: 900,
  /** Once the page's name has joined, a step of the way keeps at most this, and at most half the line. */
  stepMax: 280,
  /** How far under the title's line box its letters start. */
  titleInk: 10,
  /**
   * The large title fades out along at most this much scroll, ending where its letters meet the bar, so the
   * bar never cuts it. At rest they are close: the fade starts with the scroll there.
   */
  titleFade: 20,
};

/**
 * A tab's own page (Recipes, Cookbooks, the grocery list, Settings) has its large title at the top, which shrinks into
 * the bar as the page scrolls (`ShrinkingTitle`, docs/design/layout.md). At rest it is where a page deeper than a tab
 * has its title under its back-to line (`titlePlace`), so the title and the sheet stay where they are going from one to
 * the other.
 */
export const shrinkingTitle = {
  /** The bar it shrinks into, under the status bar: on a phone… */
  bar: 60,
  /** …and from 640px. */
  wideBar: 76,
  /** How much scroll it shrinks over, once it has moved up to where the room above it equals the room under it. */
  shrinkOver: 36,
  /** Its size in that bar, the same as every other page's bar title. */
  smallTitle: 20,
};

/**
 * Where a page's large title is at rest, on a tab and under a back-to line alike: its line box starts `top` under the
 * status bar and has `under` between it and the sheet's edge. Seen from the letters, the room above the back-to line
 * and the room under the title are equal (25 on a phone, 33 from 640px), and the two are closer together
 * (20, 25). `underHint` is the same room under a description, whose letters are smaller.
 */
export function titlePlace(width: number) {
  return width < compactBelow ? { top: 48, under: 16, underHint: 19 } : { top: 60, under: 24, underHint: 27 };
}

export const radius = {
  small: 12,
  medium: 18,
  large: 26,
  pill: 999,
};

/** The kit takes these from `src/components/ui/shadow.ts`, never from here: iOS would draw them twice as wide. */
export const shadow = {
  raised: {
    shadowColor: colors.text,
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  /** A docked line (search, the grocery list's), floating over the page: just enough to lift it off, its hairline does the rest. */
  floatingBar: {
    shadowColor: colors.text,
    shadowOpacity: 0.105,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  /** A panel docked at the bottom of the window (the grocery list's composer): its shadow falls upwards, onto the page. */
  sheet: {
    shadowColor: colors.text,
    shadowOpacity: 0.15,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: -8 },
    elevation: 12,
  },
  /** A timer's chip above the tab bar: a small dark pill lifted off the page. */
  chip: {
    shadowColor: colors.text,
    shadowOpacity: 0.24,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  /**
   * A eucalyptus button floating above the tab bar (`Button floating`, the plus beside a docked line): a little stronger
   * than the line's, as a dark fill swallows a softer shadow.
   */
  floatingAction: {
    shadowColor: colors.text,
    shadowOpacity: 0.18,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  /** The knob of a switch: a hairline of depth, no more. */
  thumb: {
    shadowColor: colors.text,
    shadowOpacity: 0.28,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
} satisfies Record<string, ViewStyle>;

/**
 * One of the shadows for what fades on Android: drawn only around it, never under it as an elevation's shadow is, which
 * shows through as a grey frame while the view is half transparent.
 */
export function shadowAround({ shadowOffset, shadowRadius, shadowOpacity }: (typeof shadow)[keyof typeof shadow]): ViewStyle {
  // The shadow's opacity as the color's alpha, two hex digits
  const alpha = Math.round(shadowOpacity * 255).toString(16).padStart(2, '0');
  return {
    boxShadow: [{ offsetX: shadowOffset.width, offsetY: shadowOffset.height, blurRadius: shadowRadius, color: `${colors.text}${alpha}` }],
  };
}

/** Opacity of disabled controls. */
export const disabledOpacity = 0.5;

/** Every cover photo has this ratio (width / height), wherever it is shown. */
export const photoAspectRatio = 4 / 3;

/** Height of the cover photo field in a form on a narrow window. It is a low banner, so the photo shown there is cropped to fit. */
export const photoBannerHeight = 128;

/** Durations of animations in milliseconds, so everything moves at the same pace. */
export const motion = {
  /** A docked line or its add action stepping aside, and coming back: quick. */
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
