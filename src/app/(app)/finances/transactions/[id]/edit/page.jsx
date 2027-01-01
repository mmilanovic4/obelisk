import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { getCategoryOptions } from "@/features/finances/categories/queries";
import { getMerchantOptions } from "@/features/finances/merchants/queries";
import { DeleteTransactionButton } from "@/features/finances/transactions/delete-transaction-button";
import { getTransaction } from "@/features/finances/transactions/queries";
import { TransactionForm } from "@/features/finances/transactions/transaction-form";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Edit transaction" };

export default async function EditTransactionPage({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const [transaction, categories, merchants, { dateFormat }] = await Promise.all([
    getTransaction(user.id, id),
    getCategoryOptions(user.id),
    getMerchantOptions(user.id),
    getPreferences(user.id),
  ]);
  if (!transaction) notFound();
  return (
    <>
      <PageHeader title="Edit transaction">
        <DeleteTransactionButton id={transaction.id} revision={transaction.revision} />
      </PageHeader>
      <TransactionForm
        transaction={transaction}
        categories={categories}
        merchants={merchants}
        dateFormat={dateFormat}
      />
    </>
  );
}
