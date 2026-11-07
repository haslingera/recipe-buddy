import { colors, radius } from '@/theme';

const ring = { width: 2.5, offset: 3, insetOffset: -5 };

// Inset rings sit in frames with radius.medium and a 1.5px border (ListGroup, Menu). The browser shrinks
// an outline's curve by its offset, so giving the row the frame's inner radius makes the ring concentric.
const frameInnerRadius = radius.medium - 1.5;

// The header back button comes from the navigation library with a 10px radius. It can only be found by the
// accessibility label the library gives it ("<previous title>, back" or "Go back"); if that ever changes,
// its ring just falls back to a rounded square.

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
[aria-label$=", back"]:focus-visible,
[aria-label="Go back"]:focus-visible {
  border-radius: ${radius.pill}px;
}
input:focus-visible,
textarea:focus-visible {
  outline: none;
  border-color: ${colors.accent} !important;
  box-shadow: 0 0 0 4px ${colors.accent}33;
}
`;

/** Global CSS for the web (focus ring). React hoists the style tag into the head. */
export function WebStyles() {
  return (
    <style href="recipe-buddy-web-styles" precedence="default">
      {css}
    </style>
  );
}
