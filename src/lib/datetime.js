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

const pad = (value) => String(value).padStart(2, "0");

export function formatDate(iso, format) {
  const [year, month, day] = iso.split("-");
  return DATE_FORMATS[format]
    .replace("YYYY", year)
    .replace("MM", month)
    .replace("DD", day);
}

/**
 * Accepts any common separator. Returns null when the text is not a real date
 * in the given order.
 */
export function parseDate(text, format) {
  const parts = text
    .trim()
    .replace(/\.$/, "")
    .split(/[.,/-]/);
  if (parts.length !== 3 || !parts.every((part) => /^\d+$/.test(part))) {
    return null;
  }
  const order = DATE_FORMATS[format].split(/[./-]/);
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

/** Accepts 24-hour and 12-hour text. Returns null when it is not a time. */
export function parseTime(text) {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(?:([ap])\.?m\.?)?$/i.exec(
    text.trim(),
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

/** 3810 becomes "1h 3m 30s" and 900 becomes "15m". */
export function formatDuration(seconds) {
  const parts = [
    [Math.floor(seconds / 3600), "h"],
    [Math.floor((seconds % 3600) / 60), "m"],
    [seconds % 60, "s"],
  ];
  const text = parts.filter(([value]) => value).map(([value, unit]) => value + unit);
  return text.join(" ") || "0s";
}
