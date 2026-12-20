// The web has no browser of its own to read a page in (see pageReader.tsx): the server reads it.
export async function readPageInBrowser(_url: string): Promise<null> {
  return null;
}

export function PageReaderHost() {
  return null;
}
