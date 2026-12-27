import { Platform } from 'react-native';

// The developer tools (Settings › Development and the component catalog at /dev/components) are for
// reviewing work on the web: local development, pull request previews and the `dev` alias. The production web
// version (`main`) is built with EXPO_PUBLIC_HIDE_DEV_TOOLS=1 (.github/workflows/web-deploy.yml) and hides them.
// Phone builds (the Android test app) never show them; on iOS and Android only a local development run does, and the
// iPhone check's own build (below).
// Expo inlines EXPO_PUBLIC_ variables at build time, so these must be read as written here.

/** The build the iPhone check photographs in a simulator (.github/workflows/ios-check.yml); never one a person installs. */
export const iosCheck = process.env.EXPO_PUBLIC_IOS_CHECK === '1' && Platform.OS === 'ios';

export const showDevTools = process.env.EXPO_PUBLIC_HIDE_DEV_TOOLS !== '1' && (Platform.OS === 'web' || __DEV__ || iosCheck);
