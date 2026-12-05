import './storage';

import { useLocales } from 'expo-localization';
import { I18n, type TranslateOptions } from 'i18n-js';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

import { atlasLanguage } from '@/lib/atlas/frame';

import { translations } from './translations';

export type Language = keyof typeof translations;
export type LanguagePreference = Language | 'system';

export const languages: Language[] = ['de', 'en'];

/** Names in their own language, so they stay recognizable whatever language is active. */
export const languageNames: Record<Language, string> = { de: 'Deutsch', en: 'English' };

const STORAGE_KEY = 'languagePreference';
const FALLBACK: Language = 'en';

const i18n = new I18n(translations);
i18n.enableFallback = true;
i18n.defaultLocale = FALLBACK;

function isLanguage(value: string | null | undefined): value is Language {
  return !!value && (languages as string[]).includes(value);
}

function readPreference(): LanguagePreference {
  // A frame of the screen atlas shows the language chosen there
  const framed = atlasLanguage();
  if (framed) return framed;
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return isLanguage(stored) ? stored : 'system';
  } catch {
    return 'system';
  }
}

type LanguageContextValue = {
  language: Language;
  preference: LanguagePreference;
  setPreference: (preference: LanguagePreference) => void;
  t: (key: string, options?: TranslateOptions) => string;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  // useLocales re-renders when the device language changes (e.g. on Android without an app restart)
  const locales = useLocales();
  const [preference, setPreferenceState] = useState<LanguagePreference>(readPreference);

  const deviceLanguage = locales.map((locale) => locale.languageCode).find(isLanguage) ?? FALLBACK;
  const language = preference === 'system' ? deviceLanguage : preference;

  const setPreference = useCallback((next: LanguagePreference) => {
    setPreferenceState(next);
    try {
      if (next === 'system') localStorage.removeItem(STORAGE_KEY);
      else localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Storage unavailable: the choice still applies until the app restarts
    }
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      preference,
      setPreference,
      t: (key, options) => i18n.t(key, { locale: language, ...options }),
    }),
    [language, preference, setPreference],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider');
  return context;
}

/** BCP 47 locale for number formatting. */
export function localeFor(language: Language) {
  return language === 'de' ? 'de-DE' : 'en-GB';
}
