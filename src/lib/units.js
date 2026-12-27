/** Canonical units (kg, m) per display unit, and stored decimal places. */
const UNITS = {
  weight: {
    METRIC: { symbol: "kg", factor: 1 },
    IMPERIAL: { symbol: "lb", factor: 0.45359237 },
    decimals: 4,
  },
  distance: {
    METRIC: { symbol: "km", factor: 1000 },
    IMPERIAL: { symbol: "mi", factor: 1609.344 },
    decimals: 2,
  },
};

/** Multiplies by a power of ten without binary rounding errors. */
function shift(value, places) {
  const [digits, exponent = "0"] = String(value).split("e");
  return Number(`${digits}e${Number(exponent) + places}`);
}

const round = (value, decimals) => shift(Math.round(shift(value, decimals)), -decimals);

export const unitSymbol = (quantity, system) => UNITS[quantity][system].symbol;

/** Rounds a canonical value to the precision the database stores. */
export const roundCanonical = (quantity, value) => round(value, UNITS[quantity].decimals);

/** Canonical value as an editable string in the user's unit. */
export function toInput(quantity, canonical, system) {
  if (canonical === null) return "";
  const value = canonical / UNITS[quantity][system].factor;
  // Two decimals would turn a small value into 0, which means something else.
  return String(value < 1 ? Number(value.toPrecision(3)) : round(value, 2));
}

/**
 * Parses a value typed in the user's unit. When the text still shows
 * `original`, that exact value is returned, so saving a form without touching a
 * field never accumulates conversion or rounding errors.
 *
 * Returns null for empty text and NaN for text that is not a number.
 */
export function fromInput(quantity, text, system, original = null) {
  const trimmed = text.trim();
  if (!trimmed) return null;
  if (original !== null && toInput(quantity, original, system) === trimmed) {
    return original;
  }
  if (!/^\d+([.,]\d+)?$/.test(trimmed)) return NaN;
  const value = Number(trimmed.replace(",", ".")) * UNITS[quantity][system].factor;
  // A value too small to store stays as it is, so that validation refuses it.
  return roundCanonical(quantity, value) || value;
}

export function formatMeasurement(quantity, canonical, system) {
  if (quantity === "distance" && system === "METRIC" && canonical < 1000) {
    return `${round(canonical, canonical < 10 ? 2 : 0)} m`;
  }
  return `${toInput(quantity, canonical, system)} ${unitSymbol(quantity, system)}`;
}

/** Groups the digits from 10 000 on with a space, which no format reads as a decimal. */
export function formatCalories(value) {
  const digits = String(value);
  const text = value < 10_000 ? digits : digits.replace(/\B(?=(\d{3})+$)/g, "\u00a0");
  return `${text} kcal`;
}
