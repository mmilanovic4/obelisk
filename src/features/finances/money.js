import { CURRENCIES } from "@/features/finances/currencies";

/*
 * An amount is a string such as "1890.50" everywhere outside the database, always with
 * two decimals. Calculations use whole hundredths as BigInt, which are exact. JavaScript
 * numbers are not, so they only ever decide how long a bar or how high a point is.
 */

/** What the database stores. */
const DECIMALS = 2;

const MAX_HUNDREDTHS = 99_999_999_999_999n; // numeric(14,2)

/** "1890.5" becomes 189050n. Throws if that would lose anything. */
export function toHundredths(amount) {
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!match) throw new TypeError("Not an amount.");
  const [, sign, whole, decimals = ""] = match;
  const value = BigInt(whole + decimals.padEnd(DECIMALS, "0"));
  return sign ? -value : value;
}

/** 189050n becomes "1890.50". */
export function toAmount(hundredths) {
  const digits = String(hundredths < 0n ? -hundredths : hundredths).padStart(3, "0");
  const sign = hundredths < 0n ? "-" : "";
  return `${sign}${digits.slice(0, -DECIMALS)}.${digits.slice(-DECIMALS)}`;
}

export const ZERO = "0.00";

/** The amounts must be of one currency, which only the caller can know. */
export const addAmounts = (...amounts) =>
  toAmount(amounts.reduce((sum, amount) => sum + toHundredths(amount), 0n));

export const subtractAmounts = (a, b) => toAmount(toHundredths(a) - toHundredths(b));

export const isNegative = (amount) => toHundredths(amount) < 0n;

export const absolute = (amount) => toAmount(BigInt(amount.replace(/[-.]/g, "")));

/** For `sort`: the smaller amount first. */
export function compareAmounts(a, b) {
  const difference = toHundredths(a) - toHundredths(b);
  return difference < 0n ? -1 : difference > 0n ? 1 : 0;
}

/** How large `part` is compared to `whole`, as a number that is only good for display. */
export const toRatio = (part, whole) =>
  Number(toHundredths(part)) / Number(toHundredths(whole));

/**
 * Tells what is wrong with the amount of a transaction, or returns null. Nothing is
 * corrected or rounded.
 */
export function findAmountProblem(text, currency) {
  if (/^\s*[-−]/.test(text)) {
    return "An amount is always positive. Mark money back for an expense as a refund.";
  }
  const match = /^(?:0|[1-9]\d*)(?:\.(\d+))?$/.exec(text);
  if (!match) return 'Use digits and a dot for decimals, for example "1100.00".';
  const decimals = Math.min(CURRENCIES[currency]?.decimals ?? DECIMALS, DECIMALS);
  if ((match[1]?.length ?? 0) > decimals) {
    return decimals
      ? `Use at most ${decimals} decimals. Nothing is rounded.`
      : `${currency} has no decimals.`;
  }
  const value = toHundredths(text);
  if (value === 0n) return "The amount must be more than 0.";
  if (value > MAX_HUNDREDTHS) return "The amount is too large.";
  return null;
}

/**
 * Converts what was typed to an amount, or returns null. The decimals can follow a dot or
 * a comma. Text with separators for thousands is refused, because "1.234" could then mean
 * two different amounts.
 */
export function parseAmount(text) {
  const trimmed = text.trim();
  return /^\d+([.,]\d{1,2})?$/.test(trimmed)
    ? toAmount(toHundredths(trimmed.replace(",", ".")))
    : null;
}

const number = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: DECIMALS,
  maximumFractionDigits: DECIMALS,
});

/**
 * "1890.50" becomes "1,890.50". Only for places that show the currency next to it. Intl
 * formats a string exactly, without converting it to a number.
 */
export const formatAmount = (amount) => number.format(amount);

/** "1890.50" becomes "1,890.50 RSD", on one line. */
export const formatMoney = (amount, currency) =>
  `${formatAmount(amount)}\u00a0${currency}`;

/** "1890.50" becomes "+1,890.50". */
export const formatChange = (amount) =>
  `${toHundredths(amount) > 0n ? "+" : ""}${formatAmount(amount)}`;
