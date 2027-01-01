import { Stat, StatList } from "@/components/stat";
import { TYPES } from "@/features/finances/config";
import { formatAmount, formatMoney, toHundredths } from "@/features/finances/money";
import { formatCount } from "@/lib/format-total";

/** The currency goes to the next line where a long amount fills the first one. */
function Money({ amount, currency }) {
  return (
    <>
      {formatAmount(amount)}{" "}
      <span className="text-sm font-medium text-muted-foreground">{currency}</span>
    </>
  );
}

/**
 * The totals of every currency from `getTotalsByCurrency`, each in a group of its own.
 * `types` are the ones that the transactions can have. A total of any other type would be
 * zero only because it was filtered out. `hideNet` leaves out the net amount, which means
 * nothing for a selection of transactions.
 */
export function CurrencySummary({
  totals,
  types = Object.keys(TYPES),
  hideNet,
  level: Heading = "h2",
}) {
  return (
    <div className="flex flex-col gap-4">
      {totals.map(({ currency, income, refunds, spending, net, count }) => (
        <section key={currency} aria-label={currency} className="flex flex-col gap-2">
          {totals.length > 1 && <Heading className="text-sm font-medium">{currency}</Heading>}
          <StatList label={`Totals in ${currency}`}>
            {types.includes("INCOME") && (
              <Stat label="Income" value={<Money amount={income} currency={currency} />} />
            )}
            {types.includes("EXPENSE") && (
              <Stat
                label="Expenses"
                value={<Money amount={spending} currency={currency} />}
                note={
                  toHundredths(refunds) > 0n &&
                  `After ${formatMoney(refunds, currency)} of refunds`
                }
              />
            )}
            {!hideNet && (
              <Stat label="Net" value={<Money amount={net} currency={currency} />} />
            )}
            <Stat label="Transactions" value={formatCount(count)} />
          </StatList>
        </section>
      ))}
    </div>
  );
}
