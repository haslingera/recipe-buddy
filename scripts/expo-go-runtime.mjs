// Writes the runtime version Expo Go looks for (`exposdk:58.0.0` for SDK 58) into app.json, for the update published to
// the `expo-go` branch (.github/workflows/ios-update.yml). Never commit what it changes: our own builds use the
// fingerprint, and the Android app would stop getting its updates.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));

const major = read('node_modules/expo/package.json').version.split('.')[0];
if (!/^\d+$/.test(major)) throw new Error(`No SDK in the installed expo version: ${major}`);

const app = read('app.json');
app.expo.runtimeVersion = `exposdk:${major}.0.0`;
writeFileSync(new URL('app.json', root), `${JSON.stringify(app, null, 2)}\n`);
console.log(`Runtime version for Expo Go: ${app.expo.runtimeVersion}`);
