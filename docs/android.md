# Android

The owner uses the Android app every day. The web build is what Claude sees most easily, but a web check alone is
never enough: anything that touches the keyboard, gestures, scrolling, text layout, Reanimated, notifications or a
native library is tried on Android before the change is handed over.

## Checking a branch on Android: Maestro

Android is checked with [Maestro](https://maestro.dev) flows run on an Android emulator in GitHub Actions, as one more
job of `.github/workflows/checks.yml`. It builds the branch's APK on the runner (no EAS build) and runs the flows
on the pull requests that change the app's code or its Maestro flows (not those that only change docs), when started
by hand, and every night on `main`. Android emulators on GitHub's runners are slow and now and then fail for no reason
of the app's; a flow that fails that way is made steadier (or the job retries it once), never just ignored, as a red
check nobody believes is worse than none.

- The flows live next to the web ones and cover the same things a person does (writing a recipe, cooking mode and
  timers, the grocery list with the keyboard …), plus what only Android shows: the keyboard, scrolling, gestures, text
  that may be cut short.
- A change that touches Android behaviour adds or changes its Maestro flow in the same pull request, with a
  `takeScreenshot` at each point worth looking at. The job keeps the screenshots as an artifact; look at them as you
  would at `ui:shoot` sheets.
- A red Android job means not done, like any other check.

It runs on GitHub's runners on purpose, like the web deploy: no Expo sandbox, no EAS build, no Expo CI/CD minutes.
The job is being added by the cooking timers work (branch `claude/timer-motion-1796733586`). Until it is merged,
Android can't be checked from a session: say so in the pull request and list what to try on the phone.

## Pitfalls the web doesn't show

- **No views inside `Text`.** A `View` nested in a `Text` crashed cooking mode on Android. Inline pieces of a line are
  `Text` too.
- **Hermes and regular expressions.** Lookbehind (`(?<=…)`, `(?<!…)`) and named groups (`(?<name>…)`) aren't safe on
  Hermes. Use plain groups and check the text before or after by hand.
- **Centering a horizontal `ScrollView`.** Content with `flexGrow: 1` and `justifyContent: 'center'` doesn't scroll on
  Android. Center it with a `minWidth` of the measured row instead.
- **`Presence` is instant on Android** (its `useInstant`), so rooms don't open there yet: what glides on the web jumps on
  Android. Check how a change looks there before relying on it.
- **Button labels get cut.** Android measures text a little narrower, so a label can lose its last word ("Add
  ingredient" shows "Add"). A button's label is one line (`numberOfLines={1}`) and must fit; check every new label on
  Android, in German too.

## Known open Android bugs

Seen in the emulator; whoever picks one up removes it here in the same pull request:

- In the recipe form, "Add ingredient", "Add group" and "Add step" show only "Add".
- The recipe form's Save button isn't above the keyboard while typing.
- Time links in cooking mode have no underline.
- No notification permission prompt appeared when the first timer started (maybe only the emulator).
