// Looks a text up and fills in its values, for `t()` (index.tsx) and nothing else.

/** The values for a text's `%{name}` places. */
export type TranslateOptions = object;

type Texts = { [key: string]: string | Texts };

function find(texts: Texts, key: string): string | null {
  let found: string | Texts | undefined = texts;
  for (const part of key.split('.')) {
    if (typeof found !== 'object') return null;
    found = found[part];
  }
  return typeof found === 'string' ? found : null;
}

/** The text at `key` ('tags.countMany') in the first of `languages` that has it, with its `%{name}` places filled in. */
export function translate(languages: Texts[], key: string, options: TranslateOptions = {}): string {
  const values = options as Record<string, unknown>;
  for (const texts of languages) {
    const text = find(texts, key);
    // A function as the replacement, so a `$&` in a recipe's title stays as it is
    if (text !== null) return text.replace(/%\{(\w+)\}/g, (_, name: string) => String(values[name] ?? `[missing "%{${name}}" value]`));
  }
  return `[missing "${key}" translation]`;
}
