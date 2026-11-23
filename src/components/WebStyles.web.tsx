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
input:hover,
textarea:hover {
  border-color: ${colors.borderStrong} !important;
}
textarea {
  scrollbar-width: thin;
  scrollbar-color: ${colors.borderStrong} transparent;
}
input:focus-visible,
textarea:focus-visible {
  outline: none;
  border-color: ${colors.accent} !important;
  box-shadow: 0 0 0 4px ${colors.accent}33;
}
/* hoverGroup: while the button at the end of a row is hovered, the row shows as a whole, so it is clear what the
   button belongs to */
@media (hover: hover) {
  [data-hover-row="pill"]:has([data-hover-trailing="true"]:hover) {
    background-color: ${colors.hoverFill};
  }
  [data-hover-row="field"]:has([data-hover-trailing="true"]:hover) textarea {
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
