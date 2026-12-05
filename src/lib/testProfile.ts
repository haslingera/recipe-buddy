// Test profiles exist only on the web (see testProfile.web.ts). iOS and Android are always the device itself.
export function testProfile(): string | null {
  return null;
}

export function profiled(name: string): string {
  return name;
}

export function signsInByItself(_profile: string): boolean {
  return false;
}

export function installTestProfile() {}

export function takeResetRequest(): boolean {
  return false;
}

export function resetTestProfile() {}
