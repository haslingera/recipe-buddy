---
name: verify-ui
description: Look at RecipeBuddy's web app the way a person would, before calling a UI change done. Screenshots of any screen state at phone, tablet and computer width; the approved mock and the app side by side; an interaction recorded frame by frame with its layout shifts. Use after building or changing any screen, component, layout or animation, when comparing with a mock, and whenever asked to check how something looks or moves.
---

# Verify UI

You can't judge UI from code. These tools let you see the web app here (Playwright and Chromium are installed in cloud sessions). Use them while building, not only at the end: after each screen or component, look, fix, look again.

All three start the web app on port 8081 when nothing answers there (the first page takes about 30 seconds while Metro bundles), and stop it again. To keep one running for several calls, start it yourself in the background first: `npx expo start --web --port 8081`.

Always pass `--out` with a folder in your scratchpad; never write screenshots into the repository.

## 1. Screenshots of states: `npm run ui:shoot`

```bash
npm run ui:shoot -- --states recipe.full,recipe.cooking --out <scratchpad>/shots
npm run ui:shoot -- --states groceries --widths 390 --lang en,de --out <scratchpad>/shots
```

- `--states` takes `screen` (all its states) or `screen.state`, from `src/lib/atlas/screens.ts`. An unknown name prints the full list. If the state you need isn't there, add it to the atlas first (CLAUDE.md, UI kit rule 7); that is part of the change anyway.
- Default widths are 390, 768 and 1280 (phone, narrow, wide). Default language `en`; add `de` whenever text changed, as German is longer.
- `--data none|some|many` chooses how many made-up recipes; `--pages 5` captures more of a long page; `--motion` keeps animations on (default is reduced motion, so stills show where things end up).
- Signed in, shared and two sets need test login, which only previews have; here every state is signed out, and the report says so.

Read `report.md` first (console errors, anything that sticks out of the window sideways), then open **every** `*.sheet.png` with the Read tool. For detail, open the single PNGs (`<screen>.<state>.<lang>.<width>.png`).

What to look for, every time:
- Alignment: do edges line up with the page title and with each other? Is the spacing the theme's (4, 8, 12, 16, 20, 24, 32)?
- Type: the right `Text` variant, nothing clipped, no awkward wraps, no orphaned single words in buttons.
- Color roles: eucalyptus (`accent`) only for what can be pressed, cherry (`danger`) only for errors and destructive actions, blueberry (`green`) only for selected or done, plum (`filled`) only for what RecipeBuddy filled in or estimated itself, honey (`mustard`) only for ratings, the grocery count and the timer ring.
- Every width: phone (tab bar at the bottom, the add button above it), 640–899 and from 900 (columns).
- Both languages, long content, empty states.
- Compared with the mock, if there is one (step 2).

## 2. The mock next to the app: `npm run ui:compare`

```bash
npm run ui:compare -- --mock docs/mocks/grocery-list.html --select '#phone' --state groceries.list --width 390 --out <scratchpad>/cmp
```

- `--mock` is an HTML mock (rendered at `--width`) or a PNG. `--select` picks the part of the mock that shows the screen when it shows several (give each frame of a mock an id).
- `--state` shoots the app in that atlas state; or `--app <png>` uses a screenshot you already have.
- The result is mock | app | difference. Light areas in the difference differ.

Then **write the list of differences** in your reply (spacing, type, color, radius, alignment, missing or extra pieces), fix each one, and run it again. What stays different gets a reason (made-up data, a deliberate change the owner agreed to). Never call a screen done without this list when a mock exists.

## 3. Motion: `npm run ui:motion`

```bash
npm run ui:motion -- --state recipe.full --do 'click=role=switch[name="Cooking mode"]' --out <scratchpad>/motion
npm run ui:motion -- --state groceries.list --do 'click=role=button[name="Add item"]' --do 'type=Milk' --do 'press=Enter' --ms 1500 --out <scratchpad>/motion
npm run ui:motion -- --url /recipe/new --width 1280 --do 'click=text=Add ingredient' --out <scratchpad>/motion
```

- Steps (`--do`, repeatable, in order): `click=`, `tap=`, `hover=` with a Playwright selector (`role=button[name="Save"]`, `text=Save`, CSS), `type=<text>`, `press=<key>`, `wait=<ms>`, `scroll=<px|end>`.
- `--ms` keeps recording after the last step (default 1200). `--width`, `--lang` as above.

Open `filmstrip.png`: frames with their time from the first step, layout shifts outlined in orange. Read `report.md` for the shifts and what moved.

Check against the spec (the mock's motion notes, `docs/design/motion.md`):
- Does it take as long as specified (`motion` in `src/theme.ts`: 120ms snap, 250ms rooms, 320ms sheets)? Count the frames between the first and the last change.
- Does every change move, or does something jump? **Every layout shift in the report is a jump** (a box changed place without a transition) unless it is the page reacting to a size change that `Presence` animates; explain or fix each.
- Does anything flash, flicker, appear twice, or move and then move back?
- With reduced motion (the shoot tool's default), does it still end in the right place?

Web only: Reanimated on iOS and Android runs on the UI thread, and the keyboard, gestures and haptics don't exist here. Whatever you can't see here goes on the "check on Android" list in the pull request, which the owner tries on the phone (CLAUDE.md, "Before calling it done").

## Performance: `npm run ui:perf`

For a change made to make motion smoother (or one that might make it slower: more animated values, a new scroll
handler), measure before and after instead of judging by eye, which on this machine sees no difference:

```bash
npm run ui:perf -- --out <scratchpad>/perf-before
npm run ui:perf -- --dist <path the report names> --against <scratchpad>/perf-before/results.json --out <scratchpad>/perf-after
```

`--dist` only for a build of the same code; after changing code leave it out, so the current code is exported. Pick
scenarios with `--scenarios tick,fold`. A scenario is in `scripts/ui/perf.mjs`; add one there for an interaction it
doesn't cover yet. To find the cause of slow frames, `npm run ui:perf -- --renders --out <scratchpad>/renders` lists
which components rendered and where the updates started (on the web every `Animated` component re-renders through React
on each frame of a JS-driven animation, so "Anonymous in X" there is X's animated views). Read the table (frames on time, missed frames, script and layout time) and the list of where the long
frames spent their time.

## 4. Then a second look

When it looks right to you, run the `ui-reviewer` agent with the mock path, the sheet and filmstrip paths and the changed files. It hasn't watched you build it, so it sees what you have stopped seeing.
