import { Asset } from 'expo-asset';
import { useEffect } from 'react';

import { breaths } from '@/components/ui/breaths';
import { tabsAwayCurve, tabsAwayDrop } from '@/components/ui/floating';
import { documentScrolls } from '@/components/ui/documentScroll';
import { sheetTransitions } from '@/components/ui/Sheet';
import { moreFontFiles, moreFontRange } from '@/fontFiles.web';
import { colors, motion, radius } from '@/theme';

/** The styled scrollbar's width where there is a mouse. */
const scrollbarWidth = 12;

const ring = { width: 2.5, offset: 3, insetOffset: -5 };


// Inset rings sit in frames with radius.medium and a 1.5px border (ListGroup, Menu). The browser shrinks
// an outline's curve by its offset, so giving the row the frame's inner radius makes the ring concentric.
const frameInnerRadius = radius.medium - 1.5;

// The rest of the body font's letters (Greek, Cyrillic): a second part of the same families, which the browser loads only
// when a text has one of them
const moreFonts = Object.entries(moreFontFiles)
  .map(([name, file]) => `@font-face { font-family: "${name}"; src: url("${Asset.fromModule(file).uri}") format("woff2"); unicode-range: ${moreFontRange}; }`)
  .join('\n');

// :focus-visible marks keyboard focus only; mouse and touch focus stay unmarked.
// The gap between control and ring shows the cream background, so red controls get a red, cream, red edge.
const css = `
${moreFonts}
/* The app scrolls inside its own scroll views, never the document: with the keyboard open a phone would otherwise
   show a second scrollbar for the page beside the one of the screen */
html,
body {
  height: 100%;
  overflow: hidden;
  /* Not even by a script or the browser: something drawn below the window (a panel rising onto it) would otherwise let
     the browser scroll the whole app up to show a field in it, and slide it back as the panel rises */
  overflow: clip;
  overscroll-behavior: none;
  /* The page's own color, so no white shows where the browser's bars or the keyboard move the page */
  background-color: ${colors.background};
}
/* Chrome on Android hides its address bar while a page scrolls down, though it isn't the document that scrolls: it lets a
   scroll view that fills the window do that (its "implicit root scroller"), unless anything around it clips it. So the
   body and what holds the tabs' pages don't; \`html\` above does, for the whole window. Tested in
   e2e/address-bar.spec.ts, as one clipping view is enough to bring the bar back */
@supports not (-webkit-touch-callout: none) {
  html body,
  div:has([data-tab-pages="true"]) {
    overflow: visible;
  }
}
/* Where only the document can hide the address bar (iPhone, Firefox on a phone) it scrolls for the page in front
   (documentScroll.web.ts): nothing from the document to that page's content clips it, or holds what is fixed. What
   stands over the page beside its scroll view (its title's band, the back-to line) stays with the window */
html[data-scrolls-document],
html[data-scrolls-document] body {
  overflow: visible;
}
html[data-scrolls-document]:has([aria-modal="true"]) {
  overflow: hidden;
}
html [data-page-holder][data-page-holder][data-page-holder] {
  overflow: visible;
  transform: none;
  will-change: auto;
}
html [data-page-scroll][data-scrolls-document][data-scrolls-document] {
  overflow: visible;
  transform: none;
  flex: none;
  min-height: 100%;
}
[data-page-scroll][data-scrolls-document] ~ * {
  position: fixed;
}
html[data-scrolls-document] [data-page-holder] {
  timeline-scope: none !important;
}
/* iOS Safari doesn't resize the page for the keyboard (and the bars come and go): the page is pinned to what is
   visible, which the effect below measures, so sheets and fields sit above the keyboard instead of being cut off */
@supports (-webkit-touch-callout: none) {
  html:not([data-scrolls-document]) body {
    position: fixed;
    left: 0;
    right: 0;
    top: var(--visible-top, 0px);
    height: var(--visible-height, 100%);
  }
}
/* Controls are pressed, not read: clicking one twice quickly would select its text instead of pressing it again */
[role="switch"],
[role="checkbox"],
[role="radio"],
[role="button"],
[role="menuitem"] {
  -webkit-user-select: none;
  user-select: none;
}
:focus-visible {
  outline: ${ring.width}px solid ${colors.accent};
  outline-offset: ${ring.offset}px;
}
/* A row of a list that ticks as a whole, with buttons in it (CheckRow with trailing): the ring goes round the whole
   row, its rounded corners and its buttons included, not round the part that ticks */
[data-hover-row="pill"] > :is([role="checkbox"], [data-row-press="true"]):focus-visible {
  outline: none;
}
[data-hover-row="pill"]:has(> :is([role="checkbox"], [data-row-press="true"]):focus-visible) {
  outline: ${ring.width}px solid ${colors.accent};
  outline-offset: ${ring.offset}px;
}
/* While a row is dragged to reorder it (useReorder), nothing under the pointer answers it: no hover (CSS or a button's
   own), no tooltip, no other cursor, no text selected on the way. The page itself keeps the events, and the drag follows
   them from the document */
html[data-reordering] {
  cursor: grabbing !important;
  user-select: none !important;
}
html[data-reordering] body, html[data-reordering] body * {
  pointer-events: none !important;
}
/* …so no row is hovered, and the held row keeps its buttons shown (Lifted) */
[data-lifted="true"] [data-hover-reveal="true"] {
  opacity: 1 !important;
}
/* A ring reaches into the items above and below. React Native Web makes every view its own layer (z-index 0), so the
   items after it would be painted over it: the item with the keyboard's focus goes on top (Presence) */
[data-presence-item="true"]:has(:focus-visible) {
  z-index: 1;
}
/* The same for rows to tick that sit close together without a Presence (a recipe's ingredients, CheckRow): the hover or
   the ring's room of the next row would cut off the ring */
[role="checkbox"]:focus-visible, [data-row-press="true"]:focus-visible,
[data-hover-row="pill"]:has(> :is([role="checkbox"], [data-row-press="true"]):focus-visible) {
  z-index: 1;
}
/* A control that shows its state on one part only (FoldLabel: the caret's round mark): the ring goes round that part */
[data-focus-ring="mark"]:focus-visible {
  outline: none;
}
[data-focus-ring="mark"]:focus-visible [data-focus-mark="true"] {
  outline: ${ring.width}px solid ${colors.accent};
  outline-offset: ${ring.offset}px;
}
[data-focus-ring="inset"]:focus-visible {
  outline-offset: ${ring.insetOffset}px;
  border-radius: ${frameInnerRadius}px;
}
input:hover,
textarea:hover {
  border-color: ${colors.borderStrong} !important;
}
/* One scrollbar style for the whole app, where there is a mouse: thin, with a warm thumb and no track.
   Chrome and Safari get the ::-webkit-scrollbar rules, which also replace the system's overlay scrollbar on a Mac.
   The standard properties are only for Firefox: where both are set, Chrome follows them and can keep the system bar.
   Not on a touch screen: a styled scrollbar there takes room beside the content, so a page that starts to scroll (a
   phone's keyboard making the window short) would push everything sideways; the system's own floats over it */
@media (hover: hover) and (pointer: fine) {
  ::-webkit-scrollbar {
    width: ${scrollbarWidth}px;
    height: ${scrollbarWidth}px;
    background: transparent;
  }
  ::-webkit-scrollbar-track,
  ::-webkit-scrollbar-corner {
    background: transparent;
  }
  ::-webkit-scrollbar-thumb {
    background-color: ${colors.borderStrong};
    border: 3px solid transparent;
    background-clip: padding-box;
    border-radius: 999px;
  }
  @supports not selector(::-webkit-scrollbar) {
    * {
      scrollbar-width: thin;
      scrollbar-color: ${colors.borderStrong} transparent;
    }
  }
}
/* A field with an error keeps its cherry frame, also under the pointer */
input[aria-invalid="true"],
textarea[aria-invalid="true"] {
  border-color: ${colors.danger} !important;
}
input:focus-visible,
textarea:focus-visible {
  outline: none;
  border-color: ${colors.accent} !important;
  box-shadow: 0 0 0 4px ${colors.accent}33;
}
/* ListLine: a line on a list being written; the caret is enough, no frame or ring */
textarea[data-list-line="true"]:focus-visible,
textarea[data-list-line="true"]:hover {
  box-shadow: none;
  border-color: transparent !important;
}
/* hoverGroup: the row as a whole shows the hover, so it doesn't flicker between its parts */
@media (hover: hover) {
  [data-hover-row="pill"]:hover {
    background-color: ${colors.hoverFill};
  }
  /* Invisible rather than gone: nothing moves when it shows, and Tab still reaches it. Keyboard focus on a button in
     the row shows it too; a text field doesn't count, since it matches :focus-visible whenever it is typed in */
  [data-hover-row]:not(:hover):not(:has(:focus-visible:not(input, textarea))) [data-hover-reveal="true"] {
    opacity: 0;
  }
  /* Not on a focused field: this rule is more specific than the focus style and would take its accent border */
  [data-hover-row="field"]:hover textarea:not(:focus-visible),
  [data-hover-row="field"]:hover [data-field-frame="true"]:not(:has(:focus-visible)) {
    border-color: ${colors.borderStrong} !important;
  }
}
/* A page has no scrollbar of the browser's where there is a mouse: it would take room beside the page, which the sheet
   can't reach. \`PageScrollbar\` floats a thin one over the sheet instead */
@media (hover: hover) and (pointer: fine) {
  [data-page-scroll="true"] {
    scrollbar-width: none;
  }
  [data-page-scroll="true"]::-webkit-scrollbar {
    display: none;
  }
}
/* A stepper, a tag field and a one-line text field are one frame with a field inside: the frame shows hover, focus
   and an error, the field inside none of its own */
[data-field-frame="true"] {
  cursor: text;
}
:is([data-stepper="true"], [data-tag-field="true"], [data-field-frame="true"]):hover {
  border-color: ${colors.borderStrong};
}
[data-field-frame="true"]:has(textarea[aria-invalid="true"]) {
  border-color: ${colors.danger} !important;
}
:is([data-stepper="true"], [data-tag-field="true"], [data-field-frame="true"]):has(:is(input, textarea):focus-visible) {
  border-color: ${colors.accent} !important;
  box-shadow: 0 0 0 4px ${colors.accent}33;
}
:is([data-stepper="true"], [data-tag-field="true"], [data-field-frame="true"]) :is(input, textarea),
:is([data-stepper="true"], [data-tag-field="true"], [data-field-frame="true"]) :is(input, textarea):hover,
:is([data-stepper="true"], [data-tag-field="true"], [data-field-frame="true"]) :is(input, textarea):focus-visible {
  border-color: transparent !important;
  box-shadow: none !important;
}
/* A field RecipeBuddy filled in stays plum until it is changed: a darker frame under the pointer, solid with a plum ring
   in focus. Named twice, so it comes before the hover and focus of other fields */
[data-filled="true"][data-filled="true"]:hover {
  border-color: ${colors.filledHover} !important;
}
[data-filled="true"][data-filled="true"][data-filled="true"]:is(:focus-visible, :has(:focus-visible)) {
  border-color: ${colors.filled} !important;
  border-style: solid !important;
  box-shadow: 0 0 0 4px ${colors.filled}33;
}
/* The tabs stepping away (TabsAwayView, floating.ts): transitions of transform alone, each on a
   layer of its own, so the browser plays them beside the page's scripts */
[data-tabs-move] {
  will-change: transform;
  transition: transform ${motion.slow}ms var(--tabs-back, cubic-bezier(${tabsAwayCurve.join(', ')}));
}
[data-tabs-still] [data-tabs-move] {
  transition: none;
}
[data-tabs-away] [data-tabs-move] {
  transition-timing-function: var(--tabs-out, cubic-bezier(${tabsAwayCurve.join(', ')}));
  transform: translateY(${tabsAwayDrop}px);
}
[data-tabs-away] [data-tabs-move="further"] {
  transform: translateY(var(--tabs-further));
}
[data-tabs-away] [data-tabs-move="sink"] {
  pointer-events: none !important;
}
/* What breathes for as long as it is there (Breathing.web.tsx): opacity alone, played by the browser */
${Object.entries(breaths)
  .map(
    ([name, { from, to, half }]) => `@keyframes breath-${name} { from { opacity: ${from}; } to { opacity: ${to}; } }
[data-breath="${name}"] { animation: breath-${name} ${half}ms cubic-bezier(0.45, 0, 0.55, 1) infinite alternate; }`,
  )
  .join('\n')}
/* A sheet coming in and going (Sheet.tsx), played by the browser in the same way. The fade is shorter than the move: the
   sheet is there while it still moves, and going it only fades at the end */
[data-sheet-part] {
  will-change: translate, opacity;
  transition:
    translate ${motion.sheet}ms cubic-bezier(${sheetTransitions.comes.join(', ')}),
    scale ${motion.sheet}ms cubic-bezier(${sheetTransitions.comes.join(', ')}),
    opacity ${sheetTransitions.fadeIn}ms linear;
}
[data-sheet-part="backdrop"] {
  will-change: opacity;
  transition: opacity ${motion.sheet}ms cubic-bezier(${sheetTransitions.comes.join(', ')});
}
[data-sheet-move="leaving"] {
  transition:
    translate ${motion.back}ms cubic-bezier(${sheetTransitions.goes.join(', ')}),
    scale ${motion.back}ms cubic-bezier(${sheetTransitions.goes.join(', ')}),
    opacity ${sheetTransitions.fadeOut}ms linear ${motion.back - sheetTransitions.fadeOut}ms;
}
[data-sheet-part="backdrop"][data-sheet-move="leaving"] {
  transition: opacity ${motion.back}ms cubic-bezier(${sheetTransitions.goes.join(', ')});
}
[data-sheet-move="below"],
[data-sheet-move="leaving"] {
  opacity: 0;
}
[data-sheet-part="sheet"]:not([data-sheet-move="up"]) {
  translate: 0 ${sheetTransitions.sheetRise}px;
}
[data-sheet-part="card"]:not([data-sheet-move="up"]) {
  translate: 0 ${sheetTransitions.cardRise}px;
  scale: ${sheetTransitions.cardScale};
}
/* Flung down by a finger: the sheet's drag goes on (Sheet.tsx) until it is out of the window, still all there */
[data-sheet-part="sheet"][data-sheet-move][data-sheet-flung] {
  translate: none;
  opacity: 1;
  transition: none;
}
[data-sheet-still] {
  transition: none;
}
`;

const styleHref = 'recipe-buddy-web-styles';

/** Global CSS for the web (focus ring, hover of inputs). React hoists the style tag into the head. */
export function WebStyles() {
  // The keyboard on a phone resizes the page (not just the visible part over it), so the screen fits above the keys
  useEffect(() => {
    const meta = document.querySelector('meta[name="viewport"]');
    if (meta && !meta.getAttribute('content')?.includes('interactive-widget')) {
      meta.setAttribute('content', `${meta.getAttribute('content') ?? 'width=device-width, initial-scale=1'}, interactive-widget=resizes-content`);
    }
    // The browser's own areas around the page (its bars, round the phone's gesture bar, and behind the keyboard while it
    // slides in after the page has shrunk) take this color where the browser lets a page choose it, instead of white: the
    // dark of the text, so the browser frames the page rather than running into it. Opened from the home screen there is
    // no browser to frame it, only the phone's status bar, which takes the page's frame as in the iOS and Android apps
    let theme = document.querySelector('meta[name="theme-color"]');
    if (!theme) {
      theme = document.createElement('meta');
      theme.setAttribute('name', 'theme-color');
      document.head.appendChild(theme);
    }
    const installed = window.matchMedia('(display-mode: standalone)');
    const color = () => theme.setAttribute('content', installed.matches ? colors.frame : colors.text);
    color();
    installed.addEventListener('change', color);
    // The body never scrolls, but a browser scrolls it anyway to show something focused outside the window (the tabs,
    // reached with the keyboard while they are away): take that back, as they come back into the window themselves
    const body = document.body;
    const stay = () => {
      if (body.scrollTop || body.scrollLeft) body.scrollTo(0, 0);
    };
    body.addEventListener('scroll', stay);
    // The same for the document, which it is where the body doesn't clip
    const stayAtTop = () => {
      if (!documentScrolls() && (window.scrollY || window.scrollX)) window.scrollTo(0, 0);
    };
    window.addEventListener('scroll', stayAtTop);
    // iOS Safari: follow the visible part of the page (it shrinks and shifts when the keyboard opens), and take back the
    // scroll it adds to show a focused field, so nothing is cut off and no white strip opens at the bottom
    const viewport = window.visualViewport;
    const unwatch = () => {
      body.removeEventListener('scroll', stay);
      window.removeEventListener('scroll', stayAtTop);
      installed.removeEventListener('change', color);
    };
    if (!viewport) return unwatch;
    const root = document.documentElement;
    // Only iOS Safari's page is pinned by them (see `css`): elsewhere they would have the browser work out the whole page's
    // styles again in every frame its address bar moves
    const pinned = typeof CSS !== 'undefined' && CSS.supports('-webkit-touch-callout', 'none');
    const follow = () => {
      if (pinned) {
        root.style.setProperty('--visible-height', `${viewport.height}px`);
        root.style.setProperty('--visible-top', `${viewport.offsetTop}px`);
      }
      stayAtTop();
    };
    follow();
    viewport.addEventListener('resize', follow);
    viewport.addEventListener('scroll', follow);
    return () => {
      unwatch();
      viewport.removeEventListener('resize', follow);
      viewport.removeEventListener('scroll', follow);
    };
  }, []);

  // React keeps the first style tag it hoisted for an href and ignores new children for it, so after a hot reload of the
  // theme an open tab would go on showing the old CSS (an old hover color, say) until it is reloaded. In development the
  // tag takes the new CSS; Fast Refresh runs this again whenever this module or one it imports changes
  useEffect(() => {
    if (!__DEV__) return;
    const tag = document.querySelector(`style[data-href="${styleHref}"]`);
    if (tag && tag.textContent !== css) tag.textContent = css;
  }, []);

  return (
    <style href={styleHref} precedence="default">
      {css}
    </style>
  );
}
