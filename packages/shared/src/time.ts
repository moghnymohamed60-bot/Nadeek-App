/** Club-local time helpers. Clubs run on their own wall clock, the database on UTC. */
export const DEFAULT_TZ = 'Africa/Cairo';

type DateLike = Date | string;
const toDate = (d: DateLike) => (typeof d === 'string' ? new Date(d) : d);
const pad = (n: number) => String(n).padStart(2, '0');

export function localParts(at: DateLike, tz: string = DEFAULT_TZ) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).formatToParts(toDate(at));
  const n = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return { year: n('year'), month: n('month'), day: n('day'), hour: n('hour') % 24, minute: n('minute') };
}

/** Calendar day (YYYY-MM-DD) of an instant, on the club's clock. */
export function ymdOf(at: DateLike, tz: string = DEFAULT_TZ): string {
  const p = localParts(at, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

/** Calendar day of a date-only value, such as a birth date. */
export function ymd(d: DateLike): string {
  return typeof d === 'string' ? d.slice(0, 10) : d.toISOString().slice(0, 10);
}

export const dateOnly = (day: string) => new Date(`${day}T00:00:00.000Z`);

/** The instant at which the club's clock shows this day and time. */
export function zonedToUtc(day: string, hour: number, minute = 0, tz: string = DEFAULT_TZ): Date {
  const wanted = dateOnly(day).getTime() + (hour * 60 + minute) * 60_000;
  let guess = wanted;
  for (let i = 0; i < 2; i++) {
    const p = localParts(new Date(guess), tz);
    const shown = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
    guess += wanted - shown;
  }
  return new Date(guess);
}

export function addDays(day: string, days: number): string {
  return new Date(dateOnly(day).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

export function addMonths(day: string, months: number): string {
  const d = dateOnly(day);
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d.getUTCDate(), last));
  return target.toISOString().slice(0, 10);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((dateOnly(to).getTime() - dateOnly(from).getTime()) / 86_400_000);

export const weekdayOf = (day: string) => dateOnly(day).getUTCDay();

/** The club week runs Saturday to Friday. */
export const weekStart = (day: string) => addDays(day, -((weekdayOf(day) + 1) % 7));

/** Age in completed years on a given day. */
export function ageOn(birth: DateLike, on: string): number {
  const b = ymd(birth);
  const years = Number(on.slice(0, 4)) - Number(b.slice(0, 4));
  return on.slice(5) < b.slice(5) ? years - 1 : years;
}

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

export function dayParts(day: string) {
  const d = dateOnly(day);
  const weekday = DAYS[d.getUTCDay()];
  const month = MONTHS[d.getUTCMonth()];
  return {
    weekday,
    weekdayShort: weekday.slice(0, 3),
    date: d.getUTCDate(),
    month,
    monthShort: month.slice(0, 3),
    year: d.getUTCFullYear(),
  };
}

/** "Sat 5 Dec" */
export function fmtDay(day: string) {
  const p = dayParts(day);
  return `${p.weekdayShort} ${p.date} ${p.monthShort}`;
}
/** "5 Dec" */
export function fmtShort(day: string) {
  const p = dayParts(day);
  return `${p.date} ${p.monthShort}`;
}
/** "14 March 2010" */
export function fmtDate(day: string) {
  const p = dayParts(day);
  return `${p.date} ${p.month} ${p.year}`;
}
/** "Saturday 5 December" */
export function fmtLong(day: string) {
  const p = dayParts(day);
  return `${p.weekday} ${p.date} ${p.month}`;
}
/** "5 – 11 December" or "26 December – 1 January" */
export function fmtSpan(from: string, to: string) {
  const a = dayParts(from);
  const b = dayParts(to);
  return a.month === b.month
    ? `${a.date} – ${b.date} ${b.month}`
    : `${a.date} ${a.month} – ${b.date} ${b.month}`;
}

/** "3:00 PM" from an hour of the day */
export function fmtHour(hour: number, minute = 0) {
  return `${hour % 12 || 12}:${pad(minute)} ${hour % 24 < 12 ? 'AM' : 'PM'}`;
}
export function fmtTime(at: DateLike, tz: string = DEFAULT_TZ) {
  const p = localParts(at, tz);
  return fmtHour(p.hour, p.minute);
}
/** "10:00 AM – 12:00 PM" or "5:00 – 6:30 PM" */
export function fmtRange(from: DateLike, to: DateLike, tz: string = DEFAULT_TZ) {
  const a = fmtTime(from, tz);
  const b = fmtTime(to, tz);
  return a.slice(-2) === b.slice(-2) ? `${a.slice(0, -3)} – ${b}` : `${a} – ${b}`;
}

export const fmtEgp = (amount: number) =>
  `EGP ${Math.round(amount).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')}`;

export const initials = (name: string) =>
  name.replace(/^Dr\.?\s+/i, '').split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('');

export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] ?? s[v] ?? s[0]}`;
}
