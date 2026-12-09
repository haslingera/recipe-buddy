# The keyboard

<!-- Moved verbatim out of CLAUDE.md, which points here. Keep it up to date in the same pull request as a change to this part of the app. -->

The keyboard: `react-native-keyboard-controller` (`KeyboardProvider` in the root layout, with reanimated and worklets) follows the on-screen keyboard frame by frame on iOS and Android, so whatever sits on it moves with it, never before or after it (React Native's own `KeyboardAvoidingView` and events jump on Android). Use its `KeyboardAvoidingView` (sheets, the recipe form), `KeyboardStickyView` (the `Composer`) and `KeyboardEvents` (`useKeyboardShown`), never React Native's own. On the web it does nothing, as the browser shrinks the page itself. It is native, so it needs a build made after it was added.
