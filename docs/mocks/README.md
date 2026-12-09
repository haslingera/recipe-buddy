# Mocks

There are two kinds of mock, and only one of them is a spec.

## Sketch: trying things out

This is where most of the iterating happens, because here it is cheap. Two or three different directions side by side,
quick and rough, each with the apps it follows. Where the idea is an interaction (a gesture, a sheet, how a list
reacts), make it clickable so the owner can try it on the phone instead of imagining it. Go round as often as it
takes; a question settled here is an afternoon of rework saved later.

A sketch may skip states and needn't use the real components. It is **never built from**: its top says "Sketch, not a
spec" in a band, and it stays in the session's scratch folder (and as an artifact for the owner). Once a direction is
chosen, the next step is a spec mock, not code.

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
8. **A build map**, at the end of the mock: a table with one row per piece of the screen (`Piece | Kit component and
   props | New? | Atlas state | Android notes`). New pieces say what they need (a new prop, or a new component that
   goes into the kit and catalog first). Android notes name what the web can't show and check the design against the
   pitfalls in `docs/android.md` (no view inside text, labels that must fit, a centered row that must still scroll).
   The owner approves the map with the mock; the build follows it piece by piece, so nothing is decided twice.

Before it is shown for approval, the builder checks it against this list. Once approved, the mock is the truth: a
change of mind goes into the mock first, then into the code. When the app has to differ from it (something the mock
couldn't know about a platform), the pull request says so and the mock is updated.
