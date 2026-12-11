# Android

The owner uses the Android app every day. The web build is what Claude sees most easily, but a web check alone is
never enough: anything that touches the keyboard, gestures, scrolling, text layout, Reanimated, notifications or a
native library is tried on Android before the change is handed over. The split: the crash tour on an emulator catches
crashes when it is run (below), the owner tries how it looks and feels on the phone.

## Checking a branch on Android: Maestro

Android has [Maestro](https://maestro.dev) flows (`e2e/android/`) whose one job is to catch crashes: the app is in daily
use, and a crash is what the owner can't afford and can't easily trace. Everything else (keyboard, scrolling, motion,
how it looks) the owner tries on the phone. They don't run by default, neither in GitHub Actions nor on the computer (the
owner's call: a run took long and was mostly ignored): only when the owner asks, by hand on an emulator, with an APK
built for it
(`npx expo prebuild --platform android`, then Gradle; `android/` is generated and never committed), through
`bash e2e/android/run.sh <apk> <results folder>`.

The flows:

- **The crash tour:** `e2e/android/crash-tour.yaml`, from a fresh install (`clearState`), signed out. It opens every
  screen once and does its main action once: the grocery list (add, tick), cookbooks (make one, open it), settings (the
  language both ways, suggestions, import, sharing, sign-in, credits), a recipe written by hand through the form
  (`_write-recipe.yaml`, a shared step run with `runFlow`), its menu, editing it, and cooking mode with a timer whose
  chip leads back to its step. It checks only that each screen comes up. Not in it: what needs an account, a camera or
  a file (sync, sharing for real, photo and file import). **A new screen, or a new main action on one, gets its stop in
  the tour** in the same pull request.
- **A crash fails it even when the screen looked fine:** `run.sh` installs the APK, runs every flow not starting with
  `_` once, and then reads the app's log: a native crash (`FATAL EXCEPTION`) or a JavaScript error nothing caught
  (`JavascriptException`, which ends a release app) fails the run, with the stack printed. Only the app's own crashes
  count: a `FATAL EXCEPTION` whose next line names another process (`Process: …`, the emulator's own apps, which
  misbehave after a snapshot start) is only mentioned as a notice. It is matched by the process name rather than
  `logcat --pid`, as the pid changes when the app starts again. There is no second attempt (it
  would double the time of every failure): look at why, and if it was the emulator, run it again. A stop that
  fails now and then is made steadier, never just skipped.
- **Where the results end up:** the results folder given to `run.sh`: a folder per flow with a screenshot at each
  `takeScreenshot` and a video between `startRecording` and `stopRecording`, plus Maestro's own output (the screen at
  the failing step) and `logcat.txt`, what the app logged (JavaScript warnings and errors, crashes).
- **Writing a flow:** tap by the visible text or the accessible name (a `Pressable`'s `accessibilityLabel`); text is
  matched as a whole, so use `.*` around part of it. A link inside a line of text (a time in a step) can't be tapped
  on its own: end the line with it and tap the line. `hideKeyboard` before tapping something the keyboard may cover.
  Text with an inline icon (a time link's clock) holds a U+FFFC character where the icon is: match `.*Bake.*11 minutes.*`,
  not `Bake 11 minutes`. Something just scrolled into view at the bottom edge sits under the floating tab bar: scroll
  until something further down shows before tapping it. `pressKey: Enter` is a key event from adb, which closes the
  grocery panel where a real keyboard's Return keeps it open: tap the round + instead. Swipe a sideways row with
  `start`/`end` percentages. Maestro grants every permission when it launches the app; to see the app ask, launch with
  `permissions: { notifications: unset }`.
- A failing crash tour means not done. It never runs in an Expo sandbox or as an EAS build.

## Pitfalls the web doesn't show

- **No views inside `Text`.** A `View` nested in a `Text` crashed cooking mode on Android. Inline pieces of a line are
  `Text` too.
- **Hermes and regular expressions.** Lookbehind (`(?<=…)`, `(?<!…)`) and named groups (`(?<name>…)`) aren't safe on
  Hermes. Use plain groups and check the text before or after by hand.
- **Centering a horizontal `ScrollView`.** Content with `flexGrow: 1` and `justifyContent: 'center'` doesn't scroll on
  Android. Center it with a `minWidth` of the measured row instead.
- **A field that arrives takes the focus once its room is open.** Android scrolls a focused field above the keyboard
  only once, as it takes the focus; a field in a `Presence` row that is still opening was focused behind the keyboard
  (which looked as if "Add ingredient" did nothing). So a `TextField` inside an arriving row waits for its room
  (`useArrival`) before it takes the focus, and on iOS and Android a focused `TextField` glides the page to keep itself
  above the keyboard once its room is open and once the keyboard is up (`usePageScroll`). Focus a new field through its
  ref or `autoFocus`, never around the kit.
- **A drag that starts on a text field.** React Native's field asks the page not to take a touch as soon as a finger
  lands on it and lets go only if it can't scroll at all, so a field whose text was a little wider than itself kept the
  drag and the page didn't scroll. `TextField` wraps its input in `FieldTouch` (`modules/field-touch`, a local native
  module, Android only), which hands a mostly vertical drag to the page unless the field still has text to scroll that
  way. The wrapper measures and lays out nothing itself: as a `LinearLayout` (`ExpoView`) it squeezed the field to the
  width of its text.
- **Button labels get cut.** Android measures text a little narrower, so a label can lose its last word ("Add
  ingredient" shows "Add"). A button's label is one line (`numberOfLines={1}`) and must fit; check every new label on
  Android, in German too.
- **Nothing outside its parent.** Android leaves what sticks out of its parent view out of the accessibility tree: it
  is drawn, but TalkBack and the flow tests can't find it. The tab bar's layer therefore reaches up to the window's top
  so the add button, the timer chips and the toast above the bar are inside it.

- **Backspace on an empty field.** Some Android keyboards don't send a key event for Backspace when the field is
  already empty, so `ListLine`'s `onBackspaceEmpty` (go to the line above, remove a cleared line) may never come. A row
  can always be removed by swiping it, through the cross on hover, or with the accessibility action "Remove".
- **Swiping inside a scrolling page.** `SwipeAway` claims a drag only once it is clearly sideways (8px, and 1.5 times
  more sideways than up or down) and then doesn't hand it back, so a slightly slanted scroll never removes a row. Check
  on the phone that scrolling the list still works when the finger starts on a row.

## Known open Android bugs

Seen in the emulator; whoever picks one up removes it here in the same pull request:

- None known right now.
