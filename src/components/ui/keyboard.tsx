// What follows the on-screen keyboard frame by frame (react-native-keyboard-controller, on Reanimated): import it from
// here, never from the library. On the web nothing of it does anything, as the browser lifts the page itself, but the
// two libraries were a fifth of the code a visit loads: there `keyboard.web.tsx` stands in for them.
export {
  KeyboardAvoidingView,
  KeyboardChatScrollView,
  KeyboardController,
  KeyboardEvents,
  KeyboardProvider,
  KeyboardStickyView,
} from 'react-native-keyboard-controller';
export { useSharedValue } from 'react-native-reanimated';
