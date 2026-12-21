// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

// Raw React Native building blocks that only the UI kit may use. Everything else builds on the kit.
const kitOnly = ['Pressable', 'TextInput', 'Text', 'Modal', 'Switch', 'TouchableOpacity', 'TouchableHighlight', 'TouchableWithoutFeedback'];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'extension/dist/*'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/components/ui/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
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
