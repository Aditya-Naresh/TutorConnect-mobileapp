// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'android/*', 'ios/*'],
  },
  {
    rules: {
      // Sheets reset their form state when opened; same choice as the web app.
      'react-hooks/set-state-in-effect': 'off',
      // HTML-entity rule; irrelevant for React Native <Text>.
      'react/no-unescaped-entities': 'off',
      'import/no-named-as-default-member': 'off',
    },
  },
]);
