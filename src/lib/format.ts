import { localeFor, type Language } from '@/i18n';

export { formatMinutesLong } from './writtenTime';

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

/** When something last happened, as a sync status says it: "just now", "5 min ago", "today, 18:40", or a date. */
export function formatSyncedTime(time: string, language: Language, t: Translate, now = new Date()): string {
  const then = new Date(time);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return t('account.justNow');
  if (minutes < 60) return t('account.minutesAgo', { minutes });
  const clock = then.toLocaleTimeString(localeFor(language), { hour: '2-digit', minute: '2-digit' });
  const day = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
  const days = Math.round((day(now) - day(then)) / 86_400_000);
  if (days === 0) return t('account.today', { time: clock });
  if (days === 1) return t('account.yesterday', { time: clock });
  return then.toLocaleString(localeFor(language), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Whether a time is on the same day as now. */
export function isToday(time: string, now = new Date()): boolean {
  const then = new Date(time);
  return then.getFullYear() === now.getFullYear() && then.getMonth() === now.getMonth() && then.getDate() === now.getDate();
}

/** A day as a short date: "2 Dec", "2. Dez.". */
export function formatShortDate(time: string, language: Language): string {
  return new Date(time).toLocaleDateString(localeFor(language), { day: 'numeric', month: 'short' });
}
