// The screen atlas (/dev/screens) shows the app in frames, which exist only on the web (see frame.web.ts). On
// Android nothing is ever opened as an atlas frame; on iOS only the iPhone check's build is (frame.ios.ts).

export function atlasLanguage(): 'de' | 'en' | null {
  return null;
}

export function atlasParam(_name: string): string | null {
  return null;
}

export function inAtlasFrame(): boolean {
  return false;
}
