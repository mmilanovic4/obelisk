import { PlusIcon } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { SegmentedNav } from "@/components/segmented-nav";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { getCategoryOptions } from "@/features/finances/categories/queries";
import { CurrencySummary } from "@/features/finances/currency-summary";
import { overviewHref } from "@/features/finances/href";
import {
  CategoriesCard,
  ChangesCard,
  ComparisonCard,
  LargestExpensesCard,
  MerchantsCard,
} from "@/features/finances/overview/cards";
import { MonthNav } from "@/features/finances/overview/month-nav";
import { hasEarlierRecords, resolveMonths } from "@/features/finances/overview/months";
import {
  getHistory,
  listCategorySums,
  listDays,
  listLargestExpenses,
  listPurchases,
  listTotals,
  overviewSchema,
} from "@/features/finances/overview/queries";
import {
  chooseCurrency,
  getRangeTotals,
  getSpendingByCategory,
  getTrend,
  rankCategories,
  rankChanges,
  rankMerchants,
} from "@/features/finances/overview/summary";
import { TrendChart } from "@/features/finances/overview/trend-chart";
import { getTotals } from "@/features/finances/totals";
import { getPreferences } from "@/features/preferences/queries";
import { formatDate, formatMonth } from "@/lib/datetime";
import { getToday } from "@/lib/period";
import { requireUser } from "@/lib/session";
import { getTimezone } from "@/lib/timezone";

export const metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }) {
  const user = await requireUser();
  const chosen = overviewSchema.parse(await searchParams);
  const timezone = await getTimezone();
  const { currencies, firstDate } = await getHistory(user.id);
  const months = resolveMonths(chosen.month, getToday(timezone), firstDate);
  const totals = await listTotals(user.id, months);
  const currency = chooseCurrency(chosen.currency, currencies, totals);

  return (
    <>
      <PageHeader title="Overview" />
      <section aria-labelledby="month" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="month" className="font-medium">
            {formatMonth(months.month)}
            {months.isCurrent && (
              <span className="font-normal text-muted-foreground"> so far</span>
            )}
          </h2>
          <MonthNav
            previous={months.previous}
            next={months.next}
            currency={chosen.currency}
            timezone={timezone}
          />
        </div>
        {totals.length > 0 ? (
          <CurrencySummary totals={totals} level="h3" />
        ) : (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>
                {currency ? "No transactions in this month" : "No transactions yet"}
              </EmptyTitle>
              <EmptyDescription>
                {currency
                  ? "Choose another month, or add what is missing."
                  : "Add a transaction or import JSON from an AI assistant."}
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button asChild>
                <Link href="/finances/transactions/new">
                  <PlusIcon />
                  Add transaction
                </Link>
              </Button>
            </EmptyContent>
          </Empty>
        )}
      </section>
      {currency && (
        <Details
          user={user}
          months={months}
          firstDate={firstDate}
          currency={currency}
          currencies={currencies}
        />
      )}
    </>
  );
}

/** Everything that is only meaningful within one currency. */
async function Details({ user, months, firstDate, currency, currencies }) {
  const { month, isCurrent, comparison, trend } = months;
  const range = { from: months.from, to: months.to };
  // The comparison needs the previous month, even if nothing was recorded before it.
  const start = [`${trend[0] ?? month}-01`, comparison.from].toSorted()[0];
  const [{ dateFormat }, categories, days, sums, previousSums, largest, purchases] =
    await Promise.all([
      getPreferences(user.id),
      getCategoryOptions(user.id),
      listDays(user.id, currency, { from: start, to: range.to }),
      listCategorySums(user.id, currency, range),
      listCategorySums(user.id, currency, comparison),
      listLargestExpenses(user.id, currency, range),
      listPurchases(user.id, currency, range),
    ]);

  const byId = new Map(categories.map((category) => [category.id, category]));
  const withCategory = (item) => ({ ...item, category: byId.get(item.idCategory) });
  const spending = getSpendingByCategory(sums);

  const previousMonth = formatMonth(comparison.month);
  const subject = comparison.isPartial ? `the same days of ${previousMonth}` : previousMonth;
  const current = getRangeTotals(days, range);
  const previous = getRangeTotals(days, comparison);
  const firstRecord = `Your first transaction is from ${formatDate(firstDate, dateFormat)}`;
  let reason = null;
  if (!hasEarlierRecords(comparison, firstDate)) {
    reason = `${firstRecord}, and that month may not be complete. Comparisons start with the second month after it.`;
  } else if (!previous) {
    reason = `No transactions in ${currency} in ${subject}.`;
  } else if (!current) {
    reason = `No transactions in ${currency} in this month.`;
  }
  const note = [
    "Compares what is recorded.",
    comparison.isPartial &&
      `Until ${formatDate(comparison.to, dateFormat)}, because this month is not over yet.`,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <section aria-label={`Details in ${currency}`} className="flex flex-col gap-4">
      {currencies.length > 1 && (
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-medium">Details in</h2>
          <SegmentedNav
            label="Currency"
            items={currencies.map((item) => ({
              label: item,
              href: overviewHref({ month: isCurrent ? undefined : month, currency: item }),
              isActive: item === currency,
            }))}
          />
        </div>
      )}
      <CategoriesCard
        categories={rankCategories(spending).map(withCategory)}
        currency={currency}
        range={range}
      />
      <TrendChart
        trend={getTrend(trend, days)}
        currency={currency}
        currentMonth={isCurrent ? month : null}
        note={firstDate.startsWith(trend[0]) && `${firstRecord}.`}
      />
      <div className="grid gap-4 lg:grid-cols-2">
        <ComparisonCard
          current={current ?? getTotals([])}
          previous={reason ? null : previous}
          subject={subject}
          currency={currency}
          note={note}
          reason={reason}
        />
        <ChangesCard
          changes={rankChanges(spending, getSpendingByCategory(previousSums)).map(
            withCategory,
          )}
          subject={subject}
          currency={currency}
          note={note}
          reason={reason}
        />
        <LargestExpensesCard
          expenses={largest}
          currency={currency}
          dateFormat={dateFormat}
        />
        <MerchantsCard merchants={rankMerchants(purchases)} currency={currency} />
      </div>
    </section>
  );
}
