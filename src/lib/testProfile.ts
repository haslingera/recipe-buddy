// Test profiles exist only on the web (see testProfile.web.ts). iOS and Android are always the device itself.
export function testProfile(): string | null {
  return null;
}

export function profiled(name: string): string {
  return name;
}

export function testLoginKey(): string | null {
  return null;
}

export function setTestLoginKey(_key: string | null) {}

export function signsInByItself(_profile: string): boolean {
  return false;
}

export function installTestProfile() {}

export function takeResetRequest(): boolean {
  return false;
}

export function resetTestProfile() {}

export function browserStorage(): Storage | null {
  return null;
}
