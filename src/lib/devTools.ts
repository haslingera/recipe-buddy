// The developer tools (Settings › Development and the component catalog at /dev/components) are for
// reviewing work: local development, pull request previews and the Android test app. The production web
// version (`main`) is built with EXPO_PUBLIC_HIDE_DEV_TOOLS=1 (.github/workflows/web-deploy.yml) and hides them.
// Expo inlines EXPO_PUBLIC_ variables at build time, so this must be read as written here.
export const showDevTools = process.env.EXPO_PUBLIC_HIDE_DEV_TOOLS !== '1';
