// On iOS only the iPhone check's build opens a state of the atlas (.github/workflows/ios-check.yml): each start of the
// app shows one, named by launch arguments (`-atlasScreen recipe -atlasState full -atlasLang de`), which iOS puts among
// the app's settings. In every other build nothing is ever opened as an atlas frame, as on Android (frame.ts).
import { Settings } from 'react-native';

import { findState, knobsOf } from '@/lib/atlas/screens';
import { iosCheck } from '@/lib/devTools';
import { knobs } from '@/lib/knobs';

/** A parameter of the state shown, e.g. `screen` or `data`, as `atlasScreen` or `atlasData` among the launch arguments. */
export function atlasParam(name: string): string | null {
  if (!iosCheck) return null;
  const value: unknown = Settings.get(`atlas${name[0].toUpperCase()}${name.slice(1)}`);
  return value === undefined || value === null ? null : String(value);
}

/** The language the state is shown in, whatever the setting (nothing is stored). */
export function atlasLanguage(): 'de' | 'en' | null {
  const value = atlasParam('lang');
  return value === 'de' || value === 'en' ? value : null;
}

export function inAtlasFrame(): boolean {
  return atlasParam('screen') !== null;
}

const opened = iosCheck ? findState(atlasParam('screen') ?? '', atlasParam('state') ?? '') : null;
if (opened) knobs.setAll(knobsOf(opened));
