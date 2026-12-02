// Lets the tests import the app's TypeScript files, whose relative imports leave out the ".ts" (Metro adds it).
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (error) {
    if (specifier.startsWith('.') && !specifier.endsWith('.ts')) return next(`${specifier}.ts`, context);
    throw error;
  }
}
