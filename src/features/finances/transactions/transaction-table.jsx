import Link from "next/link";

import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CategoryDot } from "@/features/finances/category-mark";
import { getTitle } from "@/features/finances/config";
import { transactionHref } from "@/features/finances/href";
import { formatMoney } from "@/features/finances/money";
import { formatDate } from "@/lib/datetime";
import { cn } from "@/lib/utils";

/** Money that came in has a plus sign, so that the color is not the only difference. */
export function SignedMoney({ transaction }) {
  const { type, isRefund, amount, currency } = transaction;
  const isIncoming = type === "INCOME" || isRefund;
  return (
    <span className={cn("tabular-nums", isIncoming && "text-success")}>
      {isIncoming && "+"}
      {formatMoney(amount, currency)}
    </span>
  );
}

function TransactionRow({ transaction, dateFormat }) {
  const { id, category, merchant, description, isRefund, date } = transaction;
  return (
    <TableRow className="group relative cursor-pointer hover:bg-muted">
      <TableCell className="whitespace-normal">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <Link
            href={transactionHref(id)}
            prefetch={false}
            className="font-medium wrap-anywhere after:absolute after:inset-0"
          >
            {getTitle(transaction)}
          </Link>
          {isRefund && <Badge variant="secondary">Refund</Badge>}
        </div>
        <p className="text-muted-foreground group-hover:text-foreground/80">
          <CategoryDot color={category.color} className="mr-1.5" />
          {category.name}
          {merchant && description && (
            <span className="wrap-anywhere"> · {description}</span>
          )}
        </p>
      </TableCell>
      <TableCell className="text-right font-medium">
        <SignedMoney transaction={transaction} />
        <p className="font-normal text-muted-foreground tabular-nums group-hover:text-foreground/80 sm:hidden">
          {formatDate(date, dateFormat)}
        </p>
      </TableCell>
      <TableCell className="hidden text-right tabular-nums sm:table-cell">
        {formatDate(date, dateFormat)}
      </TableCell>
    </TableRow>
  );
}

export function TransactionTable({ transactions, dateFormat }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Transaction</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead className="hidden text-right sm:table-cell">Date</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {transactions.map((transaction) => (
          <TransactionRow
            key={transaction.id}
            transaction={transaction}
            dateFormat={dateFormat}
          />
        ))}
      </TableBody>
    </Table>
  );
}
