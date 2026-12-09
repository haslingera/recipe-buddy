# Android

The owner uses the Android app every day. The web build is what Claude sees most easily, but a web check alone is
never enough: anything that touches the keyboard, gestures, scrolling, text layout, Reanimated, notifications or a
native library is tried on Android before the change is handed over.

## Checking a branch on Android: Maestro

Android is checked with [Maestro](https://maestro.dev) flows run on an Android emulator in GitHub Actions
(`.github/workflows/android-checks.yml`, its own workflow as it runs at other times than `checks.yml`). It builds the
branch's release APK on the runner (`expo prebuild`, then Gradle, x86_64 only, over-the-air updates off; no EAS build)
and runs the flows on pull requests that change the app's code or its flows (not those that only change `docs/` or
Markdown), and when started by hand (Actions › Android checks › Run workflow). There is no nightly run, to save the
account's Actions minutes: every app change reaches `main` through a pull request that ran it. The build takes
about 15 to 25 minutes, the flows a few more.

- **Where the flows live:** `e2e/android/*.yaml`, next to the web ones. Files starting with `_` are shared steps
  (`_write-recipe.yaml` types a recipe with six timed steps through the form) that the others run with `runFlow`;
  `run.sh` installs the APK and runs every other flow, each once more if it fails, as emulators on CI fail now and
  then for reasons of their own. A flow that fails twice fails the job: make it steadier, never just skip it.
- **What they cover so far:** writing a recipe by hand (`write-recipe`), cooking mode with six timers whose chips
  follow the steps, scroll sideways and lead back to their step (`cooking-timers`), the grocery list with the keyboard
  (`grocery-list`), and the app in German (`german`). Each starts from a fresh install (`clearState`), signed out.
- **Where the results end up:** the run's artifact `android-flows` (14 days): a folder per flow and attempt with a
  screenshot at each `takeScreenshot` and a video between `startRecording` and `stopRecording`, plus Maestro's own
  output (the screen at the failing step). Look at them as you would at `ui:shoot` sheets; download them with
  `gh api repos/haslingera/recipe-buddy/actions/runs/<run>/artifacts`.
- **Writing a flow:** tap by the visible text or the accessible name (a `Pressable`'s `accessibilityLabel`); text is
  matched as a whole, so use `.*` around part of it. A link inside a line of text (a time in a step) can't be tapped
  on its own: end the line with it and tap the line. `hideKeyboard` before tapping something the keyboard may cover.
- A change that touches Android behaviour adds or changes its flow in the same pull request, with a `takeScreenshot`
  at each point worth looking at. A red Android job means not done, like any other check.

It runs on GitHub's runners on purpose, like the web deploy: no Expo sandbox, no EAS build, no Expo CI/CD minutes.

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
