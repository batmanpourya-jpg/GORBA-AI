// Jalali (Solar Hijri) <-> Gregorian conversion
// Standard algorithm (Behrang/CU tables) — self-contained, no deps.

export function g2j(gy: number, gm: number, gd: number): [number, number, number] {
  const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy =
    gy <= 1600
      ? 0
      : 979;
  gy -= gy <= 1600 ? 621 : 1600;
  const gy2 =
    gm > 2 ? gy + 1 : gy;
  let days =
    365 * gy +
    Math.floor((gy2 + 3) / 4) -
    Math.floor((gy2 + 99) / 100) +
    Math.floor((gy2 + 399) / 400) -
    80 +
    gd +
    g_d_m[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm = days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return [jy, jm, jd];
}

export function j2g(jy: number, jm: number, jd: number): [number, number, number] {
  let gy =
    jy <= 979
      ? 621
      : 1600;
  jy -= jy <= 979 ? 0 : 979;
  let days =
    365 * jy +
    Math.floor(jy / 33) * 8 +
    Math.floor(((jy % 33) + 3) / 4) +
    78 +
    jd +
    (jm < 7 ? (jm - 1) * 31 : (jm - 7) * 30 + 186);
  gy += 400 * Math.floor(days / 146097);
  days %= 146097;
  if (days > 36524) {
    gy += 100 * Math.floor(--days / 36524);
    days %= 36524;
    if (days >= 365) days++;
  }
  gy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    gy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const gd = days + 1;
  const sal_a = [
    0,
    31,
    (gy % 4 === 0 && gy % 100 !== 0) || gy % 400 === 0 ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  let gm = 0;
  let gd2 = gd;
  for (gm = 1; gm <= 12; gm++) {
    if (gd2 <= sal_a[gm]) break;
    gd2 -= sal_a[gm];
  }
  return [gy, gm, gd2];
}

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

const WEEKDAYS_FA = ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];

/* All user-facing dates must be TEHRAN time — the server may live in any
 * timezone. formatToParts with timeZone solves every component at once
 * (date, weekday, hour, minute — including the +3:30 half-hour offset). */
interface TehranParts { y: number; m: number; d: number; dow: number; hour: number; minute: number }

const WD_INDEX: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

function tehranParts(date: Date): TehranParts {
  const fmt = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: false,
  });
  const p: Record<string, string> = {};
  for (const part of fmt.formatToParts(date)) p[part.type] = part.value;
  return {
    y: +p.year,
    m: +p.month,
    d: +p.day,
    dow: WD_INDEX[p.weekday as string] ?? 0,
    hour: (+p.hour || 0) % 24,
    minute: +p.minute || 0,
  };
}

export function tehranClock(date = new Date()): string {
  const p = tehranParts(date);
  return faDigits(`${p.hour}:${String(p.minute).padStart(2, "0")}`);
}

export function faDigits(s: string | number): string {
  const fa = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
  return String(s).replace(/[0-9]/g, (d) => fa[+d]);
}

export function enDigits(s: string): string {
  return s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)));
}

export function formatJalali(date: Date, opts?: { persianDigits?: boolean; withWeekday?: boolean; long?: boolean }): string {
  const tp = tehranParts(date);
  const [jy, jm, jd] = g2j(tp.y, tp.m, tp.d);
  const monthName = JALALI_MONTHS[jm - 1];
  let out: string;
  if (opts?.long) {
    out = `${jd} ${monthName} ${jy}`;
  } else {
    out = `${jy}/${String(jm).padStart(2, "0")}/${String(jd).padStart(2, "0")}`;
  }
  if (opts?.withWeekday) out = `${WEEKDAYS_FA[tp.dow]}، ${out}`;
  return opts?.persianDigits === false ? enDigits(out) : faDigits(out);
}

export function todayInfo(persianDigits = true): { fa: string; faLong: string; en: string; greeting: string } {
  const now = new Date();
  const tp = tehranParts(now);
  const fa = formatJalali(now, { persianDigits });
  const faLong = formatJalali(now, { persianDigits, withWeekday: true, long: true });
  const en = now.toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Tehran",
  });
  const hour = tp.hour;
  const greeting =
    hour < 5
      ? "امشب بدجوعی؟ 🙂"
      : hour < 12
        ? "صبحت بخیر!"
        : hour < 15
          ? "ظهرت بخیر!"
          : hour < 19
            ? "عصرت بخیر!"
            : "شبت بخیر!";
  return { fa, faLong, en, greeting };
}

export function relativeTimeFa(dateIso: string, persianDigits = true): string {
  const d = new Date(dateIso);
  const diff = Date.now() - d.getTime();
  const min = Math.floor(diff / 60000);
  let out: string;
  if (min < 1) out = "همین الان";
  else if (min < 60) out = `${min} دقیقه پیش`;
  else if (min < 60 * 24) out = `${Math.floor(min / 60)} ساعت پیش`;
  else if (min < 60 * 24 * 7) out = `${Math.floor(min / (60 * 24))} روز پیش`;
  else out = formatJalali(d, { persianDigits, long: true });
  return persianDigits ? faDigits(out) : enDigits(out);
}
