import type { Language } from './index';

/** BCP 47 locale for number formatting. In a file of its own, so the tests can load what formats numbers. */
export function localeFor(language: Language) {
  return language === 'de' ? 'de-DE' : 'en-GB';
}
