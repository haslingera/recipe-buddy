// Written by the build (`npm run extension:build`), which puts the real values in place of these: the app the
// extension opens, and the words the popup puts together itself, from src/i18n/translations.ts.
type Words = { minutes: string; hours: string; hoursMinutes: string; prep: string; cook: string };

export const appUrl: string = '';
export const texts: Record<'de' | 'en', Words> = {
  de: { minutes: '', hours: '', hoursMinutes: '', prep: '', cook: '' },
  en: { minutes: '', hours: '', hoursMinutes: '', prep: '', cook: '' },
};
