// The screen atlas (/dev/screens) shows the app in frames, which exist only on the web (see frame.web.ts). On iOS and
// Android nothing is ever opened as an atlas frame.

export type AtlasMessage = { atlas: 'ready'; profile: string | null };

export function atlasLanguage(): 'de' | 'en' | null {
  return null;
}

export function atlasScene(_name: string): boolean {
  return false;
}

export function atlasParam(_name: string): string | null {
  return null;
}

export function setScenePath(_path: string) {}

export function inAtlasFrame(): boolean {
  return false;
}

export function notifyAtlas(_message: AtlasMessage) {}
