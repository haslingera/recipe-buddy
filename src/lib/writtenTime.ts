// On its own so `npm test` can load it: format.ts pulls in the app's language provider. Used through format.ts.

type Translate = (key: string, options?: Record<string, unknown>) => string;

/** Written out for a list of recipes, where it reads as a sentence: "35 minutes", "1 hour 5 minutes". */
export function formatMinutesLong(minutes: number, t: Translate): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return [
    hours ? (hours === 1 ? t('time.longHour') : t('time.longHours', { hours })) : null,
    rest || !hours ? (rest === 1 ? t('time.longMinute') : t('time.longMinutes', { minutes: rest })) : null,
  ]
    .filter(Boolean)
    .join(' ');
}
