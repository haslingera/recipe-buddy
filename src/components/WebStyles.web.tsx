import { colors, radius } from '@/theme';

const ring = { width: 2.5, offset: 3, insetOffset: -5 };

// Inset rings sit in frames with radius.medium and a 1.5px border (ListGroup, Menu). The browser shrinks
// an outline's curve by its offset, so giving the row the frame's inner radius makes the ring concentric.
const frameInnerRadius = radius.medium - 1.5;

// :focus-visible marks keyboard focus only; mouse and touch focus stay unmarked.
// The gap between control and ring shows the cream background, so red controls get a red, cream, red edge.
const css = `
:focus-visible {
  outline: ${ring.width}px solid ${colors.accent};
  outline-offset: ${ring.offset}px;
}
[data-focus-ring="inset"]:focus-visible {
  outline-offset: ${ring.insetOffset}px;
  border-radius: ${frameInnerRadius}px;
}
/* Only the screen's own ScrollView scrolls. Without this, a phone browser with the keyboard open also scrolls the
   page itself (the layout is taller than the visible area), which shows a second scrollbar. dvh follows the
   visible area, so the app shrinks with the browser bar and the keyboard instead of overflowing. */
html,
body {
  height: 100%;
  overflow: hidden;
  overscroll-behavior: none;
}
@supports (height: 100dvh) {
  html,
  body,
  #root {
    height: 100dvh;
  }
}
input:hover,
textarea:hover {
  border-color: ${colors.borderStrong} !important;
}
/* One scrollbar style for the whole app: thin, with a warm thumb and no track.
   Chrome and Safari get the ::-webkit-scrollbar rules, which also replace the system's overlay scrollbar on a Mac.
   The standard properties are only for Firefox: where both are set, Chrome follows them and can keep the system bar. */
::-webkit-scrollbar {
  width: 12px;
  height: 12px;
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
input:focus-visible,
textarea:focus-visible {
  outline: none;
  border-color: ${colors.accent} !important;
  box-shadow: 0 0 0 4px ${colors.accent}33;
}
/* hoverGroup: the row as a whole shows the hover, so it doesn't flicker between its parts */
@media (hover: hover) {
  [data-hover-row="pill"]:hover {
    background-color: ${colors.hoverFill};
  }
  [data-hover-row="field"]:hover textarea {
    border-color: ${colors.borderStrong} !important;
  }
}
/* A stepper is one frame with a field inside: the frame shows hover and focus, the field inside none of its own */
[data-stepper="true"]:hover {
  border-color: ${colors.borderStrong};
}
[data-stepper="true"]:has(input:focus-visible) {
  border-color: ${colors.accent};
  box-shadow: 0 0 0 4px ${colors.accent}33;
}
[data-stepper="true"] input,
[data-stepper="true"] input:hover,
[data-stepper="true"] input:focus-visible {
  border-color: transparent !important;
  box-shadow: none !important;
}
`;

/** Global CSS for the web (focus ring, hover of inputs). React hoists the style tag into the head. */
export function WebStyles() {
  return (
    <style href="recipe-buddy-web-styles" precedence="default">
      {css}
    </style>
  );
}
