/* Server only: it relies on the Temporal API. */

const TREND_MONTHS = 12;

const toRange = (month, lastDay = month.daysInMonth) => ({
  from: month.toPlainDate({ day: 1 }).toString(),
  to: month.toPlainDate({ day: lastDay }).toString(),
});

/**
 * The month that the overview shows and the ones around it. `firstDate` is the date of
 * the first transaction in any currency, or null without one.
 *
 * - `comparison` is what the month is compared with: the whole previous month, or only the
 *   same days of it while the month is not over,
 * - `trend` are the months up to this one, without those before the first transaction.
 */
export function resolveMonths(chosen, today, firstDate) {
  const now = Temporal.PlainDate.from(today);
  const latest = now.toPlainYearMonth();
  const month =
    chosen && chosen < latest.toString() ? Temporal.PlainYearMonth.from(chosen) : latest;
  const previous = month.subtract({ months: 1 });
  const isCurrent = month.equals(latest);
  const isPartial = isCurrent && now.day < now.daysInMonth;
  const firstMonth = firstDate?.slice(0, 7);

  const trend = Array.from({ length: TREND_MONTHS }, (_, index) =>
    month.subtract({ months: TREND_MONTHS - 1 - index }).toString(),
  ).filter((item) => firstMonth && item >= firstMonth);

  return {
    month: month.toString(),
    ...toRange(month),
    isCurrent,
    previous: firstMonth && month.toString() > firstMonth ? previous.toString() : null,
    next: isCurrent ? null : month.add({ months: 1 }).toString(),
    comparison: {
      month: previous.toString(),
      isPartial,
      ...toRange(previous, isPartial ? Math.min(now.day, previous.daysInMonth) : undefined),
    },
    trend,
  };
}

/**
 * Whether anything was recorded before the month of a comparison. The month of the first
 * transaction is never compared with: nothing tells whether recording started in the
 * middle of it. That any later month is complete is not known either, only assumed.
 */
export const hasEarlierRecords = (comparison, firstDate) =>
  !!firstDate && firstDate.slice(0, 7) < comparison.month;
