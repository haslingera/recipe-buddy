// The native fingerprint decides whether an over-the-air update fits an installed app (.github/workflows/android-update.yml).
// Three parts of it have nothing to do with the native app, so they are hashed as they were when the installed test app
// was built, and changing them needs no new app build:
// - How the web version is exported (`web.output`, "server" since the link import has API routes): hashed as "single".
// - The React Compiler (`experiments.reactCompiler`): it only changes the JavaScript, so it is left out.
// - package.json's scripts: the npm commands for tests and tools (`e2e`, `ui:*`), which never reach the app. They are
//   hashed as the fixed list below, as the fingerprint saw them when the installed app was built (it leaves out the
//   ones that only start the app on a platform). Adding a script that does change the
//   native build (a prebuild or Gradle hook) would go unnoticed here, so such a change asks for a new app build anyway.
const builtWithScripts = {
  start: 'expo start',
  web: 'expo start --web',
  lint: 'eslint .',
  test: 'node --test scripts/recipeImport.test.mjs',
};

/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  fileHookTransform: (source, chunk) => {
    if (source.type !== 'contents' || typeof chunk !== 'string') return chunk;
    if (source.id === 'packageJson:scripts') return JSON.stringify(builtWithScripts);
    if (source.id !== 'expoConfig') return chunk;
    try {
      const config = JSON.parse(chunk);
      if (config.web && config.web.output) config.web.output = 'single';
      if (config.experiments) {
        delete config.experiments.reactCompiler;
        if (!Object.keys(config.experiments).length) delete config.experiments;
      }
      return JSON.stringify(config);
    } catch {
      return chunk;
    }
  },
};
