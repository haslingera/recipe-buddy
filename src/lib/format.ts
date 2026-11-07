import { localeFor, type Language } from '@/i18n';

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** Parses "2", "1,5", "1.5", "1/2" or "1 1/2". Empty or unreadable input gives null. */
export function parseAmount(text: string): number | null {
  const value = text.trim().replace(',', '.');
  if (!value) return null;
  const mixed = value.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3]);
  const fraction = value.match(/^(\d+)\/(\d+)$/);
  if (fraction) return Number(fraction[1]) / Number(fraction[2]);
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export function formatAmount(amount: number | null, language: Language): string {
  if (amount === null) return '';
  return amount.toLocaleString(localeFor(language), { maximumFractionDigits: 2 });
}

/** Whole positive numbers only, for servings and minutes. */
export function parseCount(text: string): number | null {
  const number = parseInt(text.trim(), 10);
  return Number.isFinite(number) && number > 0 ? number : null;
}

export function formatMinutes(minutes: number, t: Translate): string {
  if (minutes < 60) return t('time.minutes', { minutes });
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? t('time.hoursMinutes', { hours, minutes: rest }) : t('time.hours', { hours });
}

export function totalTime(prepTime: number | null, cookTime: number | null): number | null {
  if (prepTime === null && cookTime === null) return null;
  return (prepTime ?? 0) + (cookTime ?? 0);
}
