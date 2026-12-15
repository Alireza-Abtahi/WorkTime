import { getAppLang } from './i18n';

export interface JalaliDate {
  jy: number;
  jm: number; // 1-12
  jd: number; // 1-31
}

export const JALALI_MONTH_NAMES = [
  'Farvardin',
  'Ordibehesht',
  'Khordad',
  'Tir',
  'Mordad',
  'Shahrivar',
  'Mehr',
  'Aban',
  'Azar',
  'Dey',
  'Bahman',
  'Esfand',
] as const;

const JALALI_MONTH_SHORT = [
  'Far',
  'Ord',
  'Kho',
  'Tir',
  'Mor',
  'Sha',
  'Meh',
  'Aba',
  'Aza',
  'Dey',
  'Bah',
  'Esf',
] as const;

const JALALI_MONTH_NAMES_FA = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

const JALALI_MONTH_SHORT_FA = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

const WEEKDAY_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
] as const;

const WEEKDAY_LONG_FA = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
  'شنبه',
] as const;

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

const WEEKDAY_SHORT_FA = [
  'یکشنبه',
  'دوشنبه',
  'سه‌شنبه',
  'چهارشنبه',
  'پنجشنبه',
  'جمعه',
  'شنبه',
] as const;

const BREAKS = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097,
  2192, 2262, 2324, 2394, 2456, 3178,
];

function div(a: number, b: number): number {
  return Math.trunc(a / b);
}

function mod(a: number, b: number): number {
  return a - Math.trunc(a / b) * b;
}

function pad2(n: number): string {
  return String(Math.floor(Math.abs(n))).padStart(2, '0');
}

function jalCal(jy: number): { leap: number; gy: number; march: number } {
  const bl = BREAKS.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = BREAKS[0];
  let jump = 0;

  for (let i = 1; i < bl; i += 1) {
    const jm = BREAKS[i];
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }

  let n = jy - jp;
  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) {
    leapJ += 1;
  }

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) {
    n = n - jump + div(jump + 4, 33) * 33;
  }
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) {
    leap = 4;
  }

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number): number {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number): { gy: number; gm: number; gd: number } {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number): number {
  const r = jalCal(jy);
  return (
    g2d(r.gy, 3, r.march) +
    (jm - 1) * 31 -
    div(jm, 7) * (jm - 7) +
    jd -
    1
  );
}

function d2j(jdn: number): JalaliDate {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;

  if (k >= 0) {
    if (k <= 185) {
      const jm = 1 + div(k, 31);
      const jd = mod(k, 31) + 1;
      return { jy, jm, jd };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) {
      k += 1;
    }
  }

  const jm = 7 + div(k, 30);
  const jd = mod(k, 30) + 1;
  return { jy, jm, jd };
}

export function isJalaliLeapYear(jy: number): boolean {
  return jalCal(jy).leap === 0;
}

export function getJalaliMonthLength(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isJalaliLeapYear(jy) ? 30 : 29;
}

export function toJalali(gy: number, gm: number, gd: number): JalaliDate {
  return d2j(g2d(gy, gm, gd));
}

export function toGregorian(
  jy: number,
  jm: number,
  jd: number
): { gy: number; gm: number; gd: number } {
  return d2g(j2d(jy, jm, jd));
}

export function dateToJalali(date: Date): JalaliDate {
  return toJalali(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

export function dateKeyToJalali(dateKey: string): JalaliDate | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!m) return null;
  return toJalali(Number(m[1]), Number(m[2]), Number(m[3]));
}

export function jalaliToDateKey(jy: number, jm: number, jd: number): string {
  const maxDay = getJalaliMonthLength(jy, jm);
  const safeDay = Math.max(1, Math.min(jd, maxDay));
  const { gy, gm, gd } = toGregorian(jy, jm, safeDay);
  return `${gy}-${pad2(gm)}-${pad2(gd)}`;
}

export function jalaliToLocalDate(jy: number, jm: number, jd: number): Date {
  const { gy, gm, gd } = toGregorian(jy, jm, jd);
  return new Date(gy, gm - 1, gd, 0, 0, 0, 0);
}

/** Jalali month name (0-based) in the active UI language. */
export function getJalaliMonthName(monthIndex0: number): string {
  const fa = getAppLang() === 'fa';
  const names = fa ? JALALI_MONTH_NAMES_FA : JALALI_MONTH_NAMES;
  return names[monthIndex0] ?? names[0];
}

/** Converts Latin digits to Persian digits (۰۱۲۳…), used for Farsi dates. */
export function toPersianDigits(input: string | number): string {
  const digits = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(input).replace(/[0-9]/g, (d) => digits[Number(d)]);
}

export function formatJalaliMonthTitle(jy: number, monthIndex0: number): string {
  const fa = getAppLang() === 'fa';
  const names = fa ? JALALI_MONTH_NAMES_FA : JALALI_MONTH_NAMES;
  const name = names[monthIndex0] ?? names[0];
  return fa ? `${name} ${toPersianDigits(jy)}` : `${name} ${jy}`;
}

export function formatJalaliDateLong(date: Date): string {
  const fa = getAppLang() === 'fa';
  const { jy, jm, jd } = dateToJalali(date);
  const weekday = (fa ? WEEKDAY_LONG_FA : WEEKDAY_LONG)[date.getDay()];
  const monthName = (fa ? JALALI_MONTH_NAMES_FA : JALALI_MONTH_NAMES)[jm - 1];
  // Persian reads "weekday، day month year" and uses Persian digits.
  return fa
    ? `${weekday}، ${toPersianDigits(jd)} ${monthName} ${toPersianDigits(jy)}`
    : `${weekday}, ${jd} ${monthName} ${jy}`;
}

export function formatJalaliDateShort(dateKey: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateKey.trim());
  if (!m) return dateKey;
  const gDate = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(gDate.getTime())) return dateKey;
  const fa = getAppLang() === 'fa';
  const { jy, jm, jd } = dateToJalali(gDate);
  const weekday = (fa ? WEEKDAY_SHORT_FA : WEEKDAY_SHORT)[gDate.getDay()];
  const monthShort = (fa ? JALALI_MONTH_SHORT_FA : JALALI_MONTH_SHORT)[jm - 1];
  return fa
    ? `${weekday}، ${toPersianDigits(jd)} ${monthShort} ${toPersianDigits(jy)}`
    : `${weekday}, ${jd} ${monthShort} ${jy}`;
}

export function formatJalaliDateNumeric(dateKey: string): string {
  const j = dateKeyToJalali(dateKey);
  if (!j) return dateKey;
  return `${j.jy}/${pad2(j.jm)}/${pad2(j.jd)}`;
}

export function formatJalaliYearMonthKey(dateKey: string): string {
  const j = dateKeyToJalali(dateKey);
  if (!j) return '';
  return `${j.jy}-${pad2(j.jm)}`;
}
