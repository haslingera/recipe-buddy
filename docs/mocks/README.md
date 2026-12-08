# Mocks

There are two kinds of mock, and only one of them is a spec.

## Sketch: deciding what to build

A quick HTML page to try an idea or compare two or three directions. It may be rough, and it may skip states. It is
**never built from**: its top says "Sketch, not a spec" in a band, and it stays in the session's scratch folder (and
as an artifact for the owner to look at). Once a direction is chosen, the next step is a spec mock, not code.

## Spec mock: what gets built

The approved picture of the change, which the builder compares the app with screen by screen (`npm run ui:compare`,
`.claude/skills/verify-ui/SKILL.md`) and the `ui-reviewer` agent checks it against. It is kept as
`docs/mocks/<feature>.html` in the pull request that builds it. Nothing is built from a mock that isn't one.

It looks like the app because it is made of the app:

1. **The real components.** `npm run ui:mock-kit -- --out <scratch>/kit` copies the component catalog
   (`/dev/components`) out of the running app: `kit.css` (every style the components use, the fonts inlined, the
   theme as CSS variables) and one HTML file per specimen in `specimens/` with the component's real markup (`index.md`
   lists them). Paste `kit.css` into the mock's `<style>`, and a specimen's markup wherever that component goes. A
   button, a field, a row or the tab bar in a mock is then pixel for pixel the one in the app; never draw one by hand.
2. **Changing an existing screen?** Start from the app itself: `npm run ui:shoot` the screen's states and build the
   mock on top of what is there (the screenshot as the background of the frame, the changed part in real markup over
   it), so everything that isn't changing is already exact.
3. **New pieces** use the theme's variables only (`var(--color-accent)`, `var(--space-l)`, `var(--radius-medium)`,
   `.text-body` …, all in `kit.css`), are marked "new" in the mock, and go into the kit and the catalog first when
   built (CLAUDE.md, UI kit rule 3).
4. **One frame per screen state, with an id**, at a real width (390px for a phone; 768 or 1280 where the layout
   changes there), `id="<state>-<width>"`, e.g. `id="empty-390"`, so `ui:compare --select '#empty-390'` cuts it out.
   Every state that changes the layout: empty, typical, long text (a 60-character title, a 12-line step), error, busy,
   a sheet open, the keyboard up on a phone, German where it is longer.
5. **The atlas's content** (`src/lib/atlas/fixtures.ts`): the same made-up recipes as the app, so mock and app show the
   same words and the comparison is about design, not text.
6. **Motion as numbers**, beside the frame it belongs to: what moves, from where to where, how long (`--motion-*`),
   which curve, what happens with reduced motion; where it helps, played in the mock with the same values. "Smooth" is
   not a spec.
7. **What it follows**: the apps whose solution it follows (CLAUDE.md: Things 3, Linear, Apple's apps …), in one line.

Before it is shown for approval, the builder checks it against this list. When the app has to differ from the approved
mock (something the mock couldn't know about a platform), the pull request says so and the mock is updated, so it
stays the truth.
