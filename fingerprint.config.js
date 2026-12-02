// The native fingerprint decides whether an over-the-air update fits an installed app (.github/workflows/android-update.yml).
// How the web version is exported (`web.output`, "server" since the link import has API routes) has nothing to do with
// the native app, so it is hashed as it was before ("single"). Then switching it needs no new app build.
/** @type {import('@expo/fingerprint').Config} */
module.exports = {
  fileHookTransform: (source, chunk) => {
    if (source.type !== 'contents' || source.id !== 'expoConfig' || typeof chunk !== 'string') return chunk;
    try {
      const config = JSON.parse(chunk);
      if (config.web && config.web.output) config.web.output = 'single';
      return JSON.stringify(config);
    } catch {
      return chunk;
    }
  },
};
