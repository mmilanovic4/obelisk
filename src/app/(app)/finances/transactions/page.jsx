import { FileJsonIcon, PlusIcon } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { getCategoryOptions } from "@/features/finances/categories/queries";
import { KINDS } from "@/features/finances/config";
import { CurrencySummary } from "@/features/finances/currency-summary";
import { transactionsHref } from "@/features/finances/href";
import { getMerchantOptions } from "@/features/finances/merchants/queries";
import {
  getCurrencyOptions,
  listTransactions,
  transactionFiltersSchema,
} from "@/features/finances/transactions/queries";
import { TransactionFilters } from "@/features/finances/transactions/transaction-filters";
import { TransactionTable } from "@/features/finances/transactions/transaction-table";
import { getPreferences } from "@/features/preferences/queries";
import { resolvePeriod } from "@/lib/period";
import { requireUser } from "@/lib/session";
import { getTimezone } from "@/lib/timezone";

export const metadata = { title: "Transactions" };

export default async function TransactionsPage({ searchParams }) {
  const user = await requireUser();
  const filters = transactionFiltersSchema.parse(await searchParams);
  const timezone = await getTimezone();
  const range = filters.period && resolvePeriod(filters.period, timezone);
  const [{ dateFormat }, categories, merchants, currencies, result] = await Promise.all([
    getPreferences(user.id),
    getCategoryOptions(user.id),
    getMerchantOptions(user.id),
    getCurrencyOptions(user.id),
    listTransactions(user.id, { ...filters, ...range }),
  ]);
  const { totals, count, pageCount, transactions } = result;
  const { page, ...criteria } = filters;
  // An old link, or the last page after its transactions were deleted.
  if (page > pageCount) redirect(transactionsHref({ ...filters, page: pageCount }));
  const type =
    KINDS[filters.kind]?.type ??
    categories.find(({ slug }) => slug === filters.category)?.type;
  const isFiltered = Object.values(criteria).some(Boolean);

  return (
    <>
      <PageHeader title="Transactions">
        <Button asChild variant="outline">
          <Link href="/finances/transactions/import">
            <FileJsonIcon />
            Import
          </Link>
        </Button>
        <Button asChild>
          <Link href="/finances/transactions/new">
            <PlusIcon />
            Add transaction
          </Link>
        </Button>
      </PageHeader>

      <div className="flex flex-col gap-4">
        {(isFiltered || count > 0) && (
          <TransactionFilters
            key={JSON.stringify(criteria)}
            filters={filters}
            isFiltered={isFiltered}
            timezone={timezone}
            categories={categories}
            merchants={merchants}
            currencies={currencies}
            dateFormat={dateFormat}
          />
        )}
        {count > 0 ? (
          <>
            <CurrencySummary
              totals={totals}
              types={type && [type]}
              hideNet={!!(type || filters.merchant || filters.q)}
            />
            <TransactionTable transactions={transactions} dateFormat={dateFormat} />
          </>
        ) : (
          <Empty className="border py-16">
            <EmptyHeader>
              <EmptyTitle>{isFiltered ? "No matches" : "No transactions yet"}</EmptyTitle>
              <EmptyDescription>
                {isFiltered
                  ? "Change or clear the filters."
                  : "Add a transaction or import JSON from an AI assistant."}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
      </div>

      <Pagination
        page={page}
        pageCount={pageCount}
        hrefTo={(target) => transactionsHref({ ...filters, page: target })}
      />
    </>
  );
}
