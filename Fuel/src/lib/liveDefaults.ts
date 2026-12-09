/**
 * Dates and prices the dashboard starts with. With live data (NEXT_PUBLIC_USE_MOCK=false) they follow
 * today's date (Cairo time); with the sample data they stay on May 2025, which is what the samples cover.
 */
export const LIVE_DATA = process.env.NEXT_PUBLIC_USE_MOCK === 'false';

/** Egypt diesel pump price (EGP per litre) since 10 March 2026. The server uses the same number. */
export const FUEL_PRICE_EGP_PER_LITER = LIVE_DATA ? 20.5 : 15.5;

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

function cairoToday(): Date {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Cairo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
  const [y, m, d] = parts.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Today's date in Cairo, YYYY-MM-DD, at the moment it is called (changes at midnight). */
export function cairoTodayIso(): string {
  return iso(cairoToday());
}

const TODAY_DATE = LIVE_DATA ? cairoToday() : new Date(2025, 4, 31);
const YESTERDAY_DATE = new Date(
  TODAY_DATE.getFullYear(),
  TODAY_DATE.getMonth(),
  TODAY_DATE.getDate() - (LIVE_DATA ? 1 : 0)
);

export const TODAY = iso(TODAY_DATE);
/** The last whole day (reports show completed days only). */
export const LAST_FULL_DAY = iso(YESTERDAY_DATE);
export const MONTH_START = iso(new Date(TODAY_DATE.getFullYear(), TODAY_DATE.getMonth(), 1));
export const CURRENT_YEAR = String(TODAY_DATE.getFullYear());
export const CURRENT_MONTH_NUM = pad(TODAY_DATE.getMonth() + 1);
export const CURRENT_MONTH_LABEL =
  TODAY_DATE.toLocaleString('en-US', { month: 'short' }) + ' ' + CURRENT_YEAR;
export const DEFAULT_DATE_RANGE = { start: MONTH_START, end: TODAY };
export const SNAPSHOT_TIME = LIVE_DATA ? new Date() : new Date('2025-05-31T09:00:00Z');

function shift(days: number) {
  return iso(
    new Date(TODAY_DATE.getFullYear(), TODAY_DATE.getMonth(), TODAY_DATE.getDate() - days)
  );
}

const lastMonthStart = new Date(TODAY_DATE.getFullYear(), TODAY_DATE.getMonth() - 1, 1);
const lastMonthEnd = new Date(TODAY_DATE.getFullYear(), TODAY_DATE.getMonth(), 0);
const monthName = (d: Date, lang: 'en' | 'ar') =>
  d.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });

export const DATE_PRESETS = LIVE_DATA
  ? [
      {
        labelEn: `This month (Default)`,
        labelAr: 'هذا الشهر (الافتراضي)',
        start: MONTH_START,
        end: TODAY,
      },
      {
        labelEn: 'Last 7 days',
        labelAr: 'آخر 7 أيام',
        start: shift(6),
        end: TODAY,
      },
      {
        labelEn: monthName(lastMonthStart, 'en'),
        labelAr: monthName(lastMonthStart, 'ar'),
        start: iso(lastMonthStart),
        end: iso(lastMonthEnd),
      },
      {
        labelEn: 'Last 90 days',
        labelAr: 'آخر 90 يومًا',
        start: shift(89),
        end: TODAY,
      },
      {
        labelEn: `Year ${CURRENT_YEAR}`,
        labelAr: `عام ${CURRENT_YEAR}`,
        start: `${CURRENT_YEAR}-01-01`,
        end: TODAY,
      },
    ]
  : [
      {
        labelEn: 'May 2025 (Default)',
        labelAr: 'مايو 2025 (الافتراضي)',
        start: '2025-05-01',
        end: '2025-05-31',
      },
      {
        labelEn: 'Last 7 Days of May',
        labelAr: 'آخر 7 أيام من مايو',
        start: '2025-05-25',
        end: '2025-05-31',
      },
      {
        labelEn: 'April 2025',
        labelAr: 'أبريل 2025',
        start: '2025-04-01',
        end: '2025-04-30',
      },
      {
        labelEn: 'Q2 2025',
        labelAr: 'الربع الثاني 2025',
        start: '2025-04-01',
        end: '2025-06-30',
      },
      {
        labelEn: 'Full Year 2025',
        labelAr: 'عام 2025 بالكامل',
        start: '2025-01-01',
        end: '2025-12-31',
      },
    ];

/** Every day 'YYYY-MM-DD' from start to end (at most 400), for charts that must show the days without events. */
export function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  const s = new Date(`${start.slice(0, 10)}T12:00:00`);
  const e = new Date(`${end.slice(0, 10)}T12:00:00`);
  if (Number.isNaN(s.getTime()) || Number.isNaN(e.getTime())) return out;
  const p = (n: number) => String(n).padStart(2, '0');
  for (let d = s; d <= e && out.length < 400; d = new Date(d.getTime() + 86_400_000)) {
    out.push(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`);
  }
  return out;
}
