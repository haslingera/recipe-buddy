import { colors } from '@/theme';

// :focus-visible marks keyboard focus only; mouse and touch focus stay unmarked.
// The gap between control and ring shows the cream background, so red controls get a red, cream, red edge.
const css = `
:focus-visible {
  outline: 2.5px solid ${colors.accent};
  outline-offset: 3px;
}
[data-focus-ring="inset"]:focus-visible {
  outline-offset: -5px;
  border-radius: 16px;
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
