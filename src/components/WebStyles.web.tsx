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
/* hoverReveal: shown while the row is hovered or holds the focus. Without a mouse it is always shown. */
@media (hover: hover) {
  [data-reveal-target="true"] {
    opacity: 0;
    transition: opacity 120ms ease;
  }
  [data-reveal-row="true"]:hover [data-reveal-target="true"],
  [data-reveal-row="true"]:focus-within [data-reveal-target="true"] {
    opacity: 1;
  }
}
input:focus-visible,
textarea:focus-visible {
  outline: none;
  border-color: ${colors.accent} !important;
  box-shadow: 0 0 0 4px ${colors.accent}33;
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
