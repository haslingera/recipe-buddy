// The theme (src/theme.ts) as CSS variables, so a mock uses the app's exact values: --color-accent, --space-l,
// --radius-medium, --motion-base (in ms), --control-height, and a class per text style (.text-body, .text-heading …).
import { register } from 'node:module';
import { join } from 'node:path';

import { root } from './shared.mjs';

register('./stubFonts.mjs', import.meta.url);

const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

export async function themeCss() {
  const theme = await import(join(root, 'src/theme.ts'));
  const vars = [];
  for (const [name, value] of Object.entries(theme.colors)) vars.push(`--color-${kebab(name)}: ${value};`);
  for (const [name, value] of Object.entries(theme.spacing)) vars.push(`--space-${name}: ${value}px;`);
  for (const [name, value] of Object.entries(theme.radius)) vars.push(`--radius-${name}: ${value}px;`);
  for (const [name, value] of Object.entries(theme.motion)) vars.push(`--motion-${kebab(name)}: ${value}ms;`);
  vars.push(`--control-height: ${theme.controlHeight}px;`, `--label-gap: ${theme.labelGap}px;`, `--page-padding: ${theme.pagePadding}px;`, `--page-width: ${theme.pageWidth}px;`);
  for (const [name, value] of Object.entries(theme.shadow)) {
    const { shadowOffset, shadowRadius, shadowOpacity } = value;
    vars.push(`--shadow-${kebab(name)}: ${shadowOffset.width}px ${shadowOffset.height}px ${shadowRadius}px rgba(42, 29, 22, ${shadowOpacity});`);
  }
  const families = {
    DMSans_600SemiBold: "'DMSans_600SemiBold', 'DM Sans', sans-serif",
    IBMPlexSans_400Regular: "'IBMPlexSans_400Regular', 'IBM Plex Sans', sans-serif",
    IBMPlexSans_500Medium: "'IBMPlexSans_500Medium', 'IBM Plex Sans', sans-serif",
    IBMPlexSans_600SemiBold: "'IBMPlexSans_600SemiBold', 'IBM Plex Sans', sans-serif",
  };
  const text = Object.entries(theme.textStyles).map(([name, style]) => {
    const rules = [
      `font-family: ${families[style.fontFamily] ?? style.fontFamily}`,
      `font-size: ${style.fontSize}px`,
      `line-height: ${style.lineHeight}px`,
      style.letterSpacing ? `letter-spacing: ${style.letterSpacing}px` : null,
      style.textTransform ? `text-transform: ${style.textTransform}` : null,
      `color: ${style.color}`,
    ].filter(Boolean);
    return `.text-${kebab(name)} { ${rules.join('; ')}; }`;
  });
  return `:root {\n  ${vars.join('\n  ')}\n}\n${text.join('\n')}\n/* Easing: things arriving ease out, leaving ease in, rooms opening and closing ease in and out (docs/design/motion.md). */`;
}
