// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Raw React Native building blocks that only the UI kit may use. Everything else builds on the kit.
const kitOnly = ['Pressable', 'TextInput', 'Text', 'Modal', 'Switch', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback'];

// Loaded on the web only through the kit's stand-ins, as they are a fifth of the app's code and do nothing there
const nativeOnly = ['react-native-keyboard-controller', 'react-native-reanimated', 'react-native-worklets'].map((name) => ({
  name,
  message: 'Import it from @/components/ui/keyboard (which has a small stand-in for the web), so the web app does not load it. See docs/features/keyboard.md.',
}));

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'extension/dist/*'],
  },
  {
    files: ['src/components/ui/**'],
    ignores: ['src/components/ui/keyboard.tsx', 'src/components/ui/useMenuMotion.ts'],
    rules: { 'no-restricted-imports': ['error', { paths: nativeOnly }] },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            ...nativeOnly,
            {
              name: 'react-native',
              importNames: kitOnly,
              message:
                'Use the UI kit (src/components/ui, shown in /dev/components) instead of raw React Native components. If nothing fits, add the component to the kit and the catalog first. See CLAUDE.md.',
            },
          ],
        },
      ],
    },
  },
]);
