// Lets Node import src/theme.ts, whose font packages load font files only Metro understands: they become empty stubs.
export async function resolve(specifier, context, next) {
  if (specifier.startsWith('@expo-google-fonts/')) {
    return { url: `data:text/javascript,export const DMSans_500Medium='';export const DMSans_600SemiBold='';export const IBMPlexSans_400Regular='';export const IBMPlexSans_500Medium='';export const IBMPlexSans_600SemiBold='';`, shortCircuit: true };
  }
  return next(specifier, context);
}
