// Lets Node import src/theme.ts, whose font packages load font files only Metro understands: they become empty stubs.
export async function resolve(specifier, context, next) {
  if (specifier.startsWith('@expo-google-fonts/')) {
    return { url: `data:text/javascript,export const PlayfairDisplay_600SemiBold='';export const SourceSans3_400Regular='';export const SourceSans3_500Medium='';export const SourceSans3_600SemiBold='';`, shortCircuit: true };
  }
  return next(specifier, context);
}
