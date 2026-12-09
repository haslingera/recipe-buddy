# Android

The owner uses the Android app every day. The web build is what Claude sees most easily, but a web check alone is
never enough: anything that touches the keyboard, gestures, scrolling, text layout, Reanimated, notifications or a
native library is tried on Android before the change is handed over.

## Trying a branch on Android without an EAS build

What has worked (costs no EAS build from the monthly 15):

1. In an Expo sandbox (`sandbox_create`, then `sandbox_exec`), check out the branch and build a release APK:
   - set `updates.enabled: false` in `app.json` **only inside the sandbox**, so the app doesn't pull the over-the-air
     update of `main` over the branch;
   - `npx expo prebuild -p android --no-install`
   - `cd android && ./gradlew assembleRelease -PreactNativeArchitectures=x86_64 --max-workers=4` (without the worker
     limit the sandbox stops answering).
2. Make the APK an artifact of the sandbox (`sandbox_artifact_create`) and start it in an emulator with
   `simulator_start` (`applicationArchiveUrl` = the artifact).
3. Go through the pull request's "check on Android" list with the automation tools (`automation_tap`,
   `automation_type`, `automation_scroll`) and a screenshot (`automation_take_screenshot`) for each item. Say which
   items passed and attach what failed.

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

## Tests on Android

`.github/workflows/checks.yml` runs the web checks. An automatic Android click-through (Maestro on an emulator in
GitHub Actions) is planned as another job there, reusing the flows of `e2e/` as its list of what to try.
