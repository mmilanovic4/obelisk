/**
 * The currencies that new transactions can have, by ISO 4217 code. To support another
 * one, add it here. The database stores two decimals, so a currency with three, such as
 * KWD, would also need a wider column.
 */
export const CURRENCIES = {
  RSD: { name: "Serbian dinar", decimals: 2 },
  EUR: { name: "Euro", decimals: 2 },
};

export const CURRENCY_CODES = Object.keys(CURRENCIES);

/** For `sort`: the supported ones in their own order, then any others by their code. */
export function compareCurrencies(a, b) {
  const rank = (code) => CURRENCY_CODES.indexOf(code) + 1 || Infinity;
  return rank(a) === rank(b) ? a.localeCompare(b) : rank(a) - rank(b);
}
