/*
 * Dates are ISO strings (YYYY-MM-DD) and times are 24-hour strings (HH:mm or
 * HH:mm:ss) everywhere except in what the user sees and types.
 */

export const DATE_FORMATS = {
  DMY_DOT: "DD.MM.YYYY",
  DMY_SLASH: "DD/MM/YYYY",
  MDY_SLASH: "MM/DD/YYYY",
  YMD_DASH: "YYYY-MM-DD",
};

export const TIME_FORMATS = {
  H24: "18:30",
  H12: "6:30 PM",
};

/** The date of a `Date` that the database returned for a date without a time. */
export const toIsoDate = (date) => date.toISOString().slice(0, 10);

const pad = (value) => String(value).padStart(2, "0");

const DATE_SEPARATOR = /[./-]/;

export function formatDate(iso, format) {
  const [year, month, day] = iso.split("-");
  return DATE_FORMATS[format]
    .replace("YYYY", year)
    .replace("MM", month)
    .replace("DD", day);
}

const weekday = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });

/** "2026-12-26" becomes "Sat". */
export const formatWeekday = (iso) => weekday.format(new Date(iso));

const month = new Intl.DateTimeFormat("en", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "2026-12" becomes "December 2026". */
export const formatMonth = (iso) => month.format(new Date(iso));

const shortMonth = new Intl.DateTimeFormat("en", { month: "short", timeZone: "UTC" });

/** "2026-12" becomes "Dec". */
export const formatShortMonth = (iso) => shortMonth.format(new Date(iso));

/**
 * Splits typed text into parts of these lengths, or returns null when that would be a
 * guess. Digits without a separator may cover several parts, but only whole ones: "2612."
 * is a day and a month, while "188:" is not an hour and a minute. After a separator at the
 * end, the last part is empty.
 */
function toParts(text, lengths) {
  const typed = text.replace(/[\s.,:/-]+$/, "");
  if (!typed) return [""];
  const isEnded = typed !== text;
  const runs = typed.split(/\s*[.,:/-]\s*|\s+/);
  const parts = [];
  for (const [index, run] of runs.entries()) {
    const hasSeparator = isEnded || index < runs.length - 1;
    let rest = run;
    while (parts.length < lengths.length - 1 && rest.length > lengths[parts.length]) {
      parts.push(rest.slice(0, lengths[parts.length]));
      rest = rest.slice(parts.at(-1).length);
    }
    const isGuess = rest !== run && hasSeparator && rest.length < lengths[parts.length];
    if (!run || isGuess) return null;
    parts.push(hasSeparator ? pad(rest) : rest);
  }
  if (parts.length > lengths.length) return null;
  if (isEnded && parts.length < lengths.length) parts.push("");
  return parts;
}

/**
 * Adds the separators and leading zeros to a date that is being typed, so "2612"
 * becomes "26.12." and "6.1." becomes "06.01.". Digits are never dropped: a year cut
 * off after two of them would be another year. An ISO date is converted, and text that
 * cannot be a date stays as it is.
 */
export function completeDate(text, format) {
  const trimmed = text.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return formatDate(trimmed, format);
  if (/[^\d\s.,/-]/.test(trimmed)) return text;

  const [separator] = DATE_FORMATS[format].match(DATE_SEPARATOR);
  const lengths = DATE_FORMATS[format].split(separator).map((part) => part.length);
  const parts = toParts(trimmed, lengths);
  if (!parts) return text;
  const isFull = parts.at(-1).length === lengths[parts.length - 1];
  if (isFull && parts.length < lengths.length) parts.push("");
  return parts.join(separator);
}

/** Whether text is short enough for a date. Every format has the same length. */
export const fitsDate = (text) => text.length <= DATE_FORMATS.YMD_DASH.length;

/**
 * Accepts any common separator, or none. Returns null when the text is not a real
 * date in the given order.
 */
export function parseDate(text, format) {
  const parts = completeDate(text, format).split(DATE_SEPARATOR);
  if (parts.length !== 3 || !parts.every((part) => /^\d+$/.test(part))) {
    return null;
  }
  const order = DATE_FORMATS[format].split(DATE_SEPARATOR);
  const part = (name) => Number(parts[order.indexOf(name)]);
  const [year, month, day] = [part("YYYY"), part("MM"), part("DD")];
  if (year < 1900 || year > 9999) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  const isReal =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
  return isReal ? `${year}-${pad(month)}-${pad(day)}` : null;
}

export function formatTime(time, format) {
  if (format === "H24") return time;
  const [hour, ...rest] = time.split(":");
  const value = Number(hour);
  return `${value % 12 || 12}:${rest.join(":")} ${value < 12 ? "AM" : "PM"}`;
}

/**
 * Does for a 24-hour time what `completeDate` does for a date, so "1830" becomes
 * "18:30". Seconds are optional, so no colon follows the minutes.
 */
export function completeTime(text) {
  if (/[^\d:.,]/.test(text)) return text;
  const parts = toParts(text, [2, 2, 2]);
  if (!parts) return text;
  if (parts.length === 1 && parts[0].length === 2) parts.push("");
  return parts.join(":");
}

/**
 * Whether text is short enough for a 24-hour time with seconds. Three digits in a row, as
 * in "188:30", are too many for any part of it.
 */
export const fitsTime = (text) => text.length <= "HH:mm:ss".length && !/\d{3}/.test(text);

/**
 * Accepts 24-hour and 12-hour text, the former also without a colon. Returns null when
 * it is not a time.
 */
export function parseTime(text) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:([ap])\.?m\.?)?$/i.exec(
    completeTime(text.trim()),
  );
  if (!match) return null;
  const [, hourText, minute, second, meridiem] = match;
  let hour = Number(hourText);
  if (meridiem) {
    if (hour < 1 || hour > 12) return null;
    hour = (hour % 12) + (meridiem.toLowerCase() === "p" ? 12 : 0);
  }
  if (hour > 23 || Number(minute) > 59 || Number(second ?? 0) > 59) return null;
  return [pad(hour), minute, ...(second ? [second] : [])].join(":");
}

/**
 * 3810 becomes "1h 3m 30s" and 900 becomes "15m". A zero stays only between two other
 * units, as in "1h 0m 5s".
 */
export function formatDuration(seconds) {
  const parts = [
    [Math.floor(seconds / 3600), "h"],
    [Math.floor((seconds % 3600) / 60), "m"],
    [seconds % 60, "s"],
  ];
  const isUsed = ([value]) => value > 0;
  const used = parts.slice(parts.findIndex(isUsed), parts.findLastIndex(isUsed) + 1);
  return used.map(([value, unit]) => value + unit).join(" ") || "0s";
}
