// Lets the tests import the app's TypeScript files, whose relative imports leave out the ".ts" (Metro adds it).
// `@/i18n` is a React file; the app's plain files take only `localeFor` from it.
export async function resolve(specifier, context, next) {
  if (specifier === '@/i18n') return next(new URL('../src/i18n/locale.ts', import.meta.url).href, context);
  try {
    return await next(specifier, context);
  } catch (error) {
    if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return next(`${specifier}.ts`, context);
    throw error;
  }
}
