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

// Which sheet is open belongs beside the page's state (`useOpened`): as state of the page, opening or closing the sheet
// renders the whole page first, and on a phone the sheet stands still meanwhile
const sheetsInOpened = {
  selector: 'JSXElement[openingElement.name.name="SheetPresence"]:not(JSXElement[openingElement.name.name="WhenOpened"] JSXElement)',
  message: 'Put SheetPresence inside WhenOpened and keep what is open in useOpened (src/lib/useOpened.tsx), so the page is not rendered as its sheet moves. See docs/design/motion.md.',
};
// Pages with little on them, where a render costs next to nothing, and useRecipeActions, whose sheets go into its WhenOpened
const lightPages = [
  'src/components/recipe/useRecipeActions.tsx',
  'src/components/recipe/LinkImportField.tsx',
  'src/components/recipe/CoverPhotoField.tsx',
  'src/app/sent/*',
  'src/app/from-photo.tsx',
  'src/app/add.tsx',
  'src/app/**/dev/**',
  'src/app/**/sharing.tsx',
  'src/app/**/settings.tsx',
  'src/app/**/sent-recipes.tsx',
];

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'extension/dist/*'],
  },
  {
    files: ['src/components/ui/**'],
    ignores: ['src/components/ui/keyboard.tsx', 'src/components/ui/useMenuMotion.ts', 'src/components/ui/Fold.tsx'],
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
  {
    files: ['src/**/*.tsx'],
    ignores: ['src/components/ui/**', ...lightPages],
    rules: { 'no-restricted-syntax': ['error', sheetsInOpened] },
  },
]);
