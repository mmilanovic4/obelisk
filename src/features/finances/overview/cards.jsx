import { TextLink } from "@/components/text-link";
import { CategoryBar, CategoryDot, CategoryName } from "@/features/finances/category-mark";
import { getTitle } from "@/features/finances/config";
import { transactionHref, transactionsHref } from "@/features/finances/href";
import { formatAmount, formatChange, subtractAmounts } from "@/features/finances/money";
import { formatDate } from "@/lib/datetime";
import { formatShare } from "@/lib/format-total";

/* All amounts on a card are of one currency, which its title names. */

function Card({ id, title, currency, note, children }) {
  return (
    <section
      aria-labelledby={id}
      className="flex min-w-0 flex-col gap-3 rounded-lg border bg-card p-3 text-sm"
    >
      <div>
        <h3 id={id} className="font-medium">
          {title} <span className="font-normal text-muted-foreground">· {currency}</span>
        </h3>
        {note && <p className="text-xs text-muted-foreground tabular-nums">{note}</p>}
      </div>
      {children}
    </section>
  );
}

const Nothing = ({ children }) => <p className="text-muted-foreground">{children}</p>;

/** `range` are the dates of the month, for the links to its transactions. */
export function CategoriesCard({ categories, currency, range }) {
  const hasNegative = categories.some(({ share }) => share === null);
  return (
    <Card
      id="categories"
      title="Spending by category"
      currency={currency}
      note={
        hasNegative &&
        "Categories whose refunds cover their expenses are not part of the percentages."
      }
    >
      {categories.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 md:grid-cols-[fit-content(16rem)_minmax(0,1fr)_auto]">
          {categories.map(({ category, amount, share, length }) => (
            <li
              key={category.id}
              className="col-span-full grid grid-cols-subgrid items-center gap-y-1.5"
            >
              <TextLink
                href={transactionsHref({ category: category.slug, currency, ...range })}
                prefetch={false}
              >
                <CategoryName category={category} />
              </TextLink>
              <div className="order-last col-span-full md:order-none md:col-span-1">
                <CategoryBar color={category.color} length={length} />
              </div>
              <div className="text-right tabular-nums">
                <span className="font-medium">{formatAmount(amount)}</span>
                {share !== null && (
                  <span className="text-muted-foreground"> · {formatShare(share)}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <Nothing>No expenses in this month.</Nothing>
      )}
    </Card>
  );
}

const COMPARED = { income: "Income", spending: "Expenses", net: "Net" };

/**
 * `current` and `previous` are totals from `getTotals`, and `subject` names the previous
 * ones. Without `previous`, `reason` tells why there is nothing to compare.
 */
export function ComparisonCard({ current, previous, subject, currency, note, reason }) {
  return (
    <Card
      id="comparison"
      title={`Compared with ${subject}`}
      currency={currency}
      note={previous && note}
    >
      {previous ? (
        // Very large amounts can be wider than a phone.
        <div className="overflow-x-auto">
          <table className="w-full tabular-nums">
            <thead className="text-xs text-muted-foreground">
              <tr>
                <td />
                <th scope="col" className="pb-1 text-right font-medium">
                  Before
                </th>
                <th scope="col" className="pb-1 pl-3 text-right font-medium">
                  Now
                </th>
                <th scope="col" className="pb-1 pl-3 text-right font-medium">
                  Change
                </th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(COMPARED).map(([key, label]) => (
                <tr key={key}>
                  <th scope="row" className="py-1 text-left font-normal">
                    {label}
                  </th>
                  <td className="py-1 text-right text-muted-foreground">
                    {formatAmount(previous[key])}
                  </td>
                  <td className="py-1 pl-3 text-right">{formatAmount(current[key])}</td>
                  <td className="py-1 pl-3 text-right font-medium">
                    {formatChange(subtractAmounts(current[key], previous[key]))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Nothing>{reason}</Nothing>
      )}
    </Card>
  );
}

export function ChangesCard({ changes, subject, currency, note, reason }) {
  return (
    <Card
      id="changes"
      title="Largest category changes"
      currency={currency}
      note={!reason && note}
    >
      {changes.length > 0 && !reason ? (
        <ul className="flex flex-col gap-2">
          {changes.map(({ category, amount, before, change }) => (
            <li key={category.id} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <CategoryName category={category} />
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatAmount(before)} → {formatAmount(amount)}
                </p>
              </div>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatChange(change)}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <Nothing>{reason ?? `No category differs from ${subject}.`}</Nothing>
      )}
    </Card>
  );
}

export function LargestExpensesCard({ expenses, currency, dateFormat }) {
  return (
    <Card id="largest" title="Largest expenses" currency={currency}>
      {expenses.length ? (
        <ol className="flex flex-col gap-2">
          {expenses.map(({ id, category, date, amount, ...texts }) => (
            <li key={id} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <TextLink
                  href={transactionHref(id)}
                  prefetch={false}
                  className="wrap-anywhere"
                >
                  {getTitle(texts)}
                </TextLink>
                <p className="text-xs text-muted-foreground tabular-nums">
                  <CategoryDot color={category.color} className="mr-1.5 size-2" />
                  {category.name} · {formatDate(date, dateFormat)}
                </p>
              </div>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatAmount(amount)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <Nothing>No expenses in this month.</Nothing>
      )}
    </Card>
  );
}

export function MerchantsCard({ merchants, currency }) {
  return (
    <Card
      id="merchants"
      title="Frequent merchants"
      currency={currency}
      note={merchants.length > 0 && "With at least three expenses, before refunds."}
    >
      {merchants.length ? (
        <ol className="flex flex-col gap-2">
          {merchants.map(({ id, name, count, amount }) => (
            <li key={id} className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="wrap-anywhere">{name}</p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {count} expenses
                </p>
              </div>
              <span className="font-medium whitespace-nowrap tabular-nums">
                {formatAmount(amount)}
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <Nothing>No merchant has three or more expenses in this month.</Nothing>
      )}
    </Card>
  );
}
