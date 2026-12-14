// Links the system opens the app with, before Expo Router reads them. A link or text shared to RecipeBuddy from another
// app (expo-sharing) arrives as `recipebuddy://expo-sharing`: it opens the Add page, which takes what was shared and
// reads it (docs/features/import.md, "Shared to RecipeBuddy"). Everything else goes on as it came.
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  try {
    if (new URL(path).hostname === 'expo-sharing') {
      // A new value each time, so a share while the Add page is already open starts afresh
      return `/add?shared=${Date.now()}`;
    }
  } catch {
    // Not a full address (a path of the app): nothing to change
  }
  return path;
}
