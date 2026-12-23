const { getDefaultConfig } = require('expo/metro-config');

const { onePageShell } = require('./scripts/devShell');

const config = getDefaultConfig(__dirname);

// Development only: pages are rendered on the server once instead of on every load (see scripts/devShell.js)
if (process.env.DEV_RENDER_EVERY_PAGE !== '1') config.server.enhanceMiddleware = onePageShell;

module.exports = config;
