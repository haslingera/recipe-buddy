// The web doesn't read the page itself: a browser may not read other sites' pages. The server does (see pageFromPhone.ts).
export async function pageFromPhone(_address: string): Promise<undefined> {
  return undefined;
}
