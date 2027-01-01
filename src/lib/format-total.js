import { toRounded, unitSymbol } from "@/lib/units";

/*
 * Texts for totals, such as in summary cards. They are shorter than the values of a
 * single activity, which keep their full precision (see formatDuration and
 * formatMeasurement). The caller decides what to show when nothing was recorded.
 */

const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

/** 1250 becomes "1,250". */
export const formatCount = (value) => number.format(value);

/** 1 becomes "1 day" and 12 becomes "12 days". */
export const formatDays = (value) =>
  `${formatCount(value)} ${value === 1 ? "day" : "days"}`;

/** 0.624 becomes "62%". Only a whole is 100%, and only nothing is 0%. */
export function formatShare(share) {
  const percent = Math.round(share * 100);
  if (percent === 0 && share > 0) return "<1%";
  if (percent === 100 && share < 1) return ">99%";
  return `${percent}%`;
}

/** 37530 becomes "10h 25m". Seconds are left out, not rounded. */
export function formatTotalDuration(seconds) {
  if (seconds > 0 && seconds < 60) return "<1m";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const parts = [hours && `${number.format(hours)}h`, minutes && `${minutes}m`];
  return parts.filter(Boolean).join(" ") || "0m";
}

/** 4972 becomes "4,972 kcal". */
export const formatTotalCalories = (value) => `${number.format(value)} kcal`;

/** With up to two decimals in the user's unit, whatever the size of the value. */
function formatTotalMeasurement(quantity, canonical, system) {
  const value = toRounded(quantity, canonical, system);
  // Zero would mean something else.
  const text = canonical > 0 && value === 0 ? "<0.01" : number.format(value);
  return `${text} ${unitSymbol(quantity, system)}`;
}

/** Meters as "8.09 km" or "5.03 mi", also below one kilometer. */
export const formatTotalDistance = (meters, system) =>
  formatTotalMeasurement("distance", meters, system);

/** Kilograms as "12,500 kg" or "27,557.78 lb". */
export const formatTotalWeight = (kilograms, system) =>
  formatTotalMeasurement("weight", kilograms, system);
