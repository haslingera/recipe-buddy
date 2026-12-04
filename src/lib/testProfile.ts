// Test profiles exist only on the web (see testProfile.web.ts). iOS and Android are always the device itself.
export function testProfile(): string | null {
  return null;
}

export function profiled(name: string): string {
  return name;
}

export function installTestProfile() {}
