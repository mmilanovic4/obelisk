import { PageHeader } from "@/components/page-header";
import { getCategoryOptions } from "@/features/finances/categories/queries";
import { getMerchantOptions } from "@/features/finances/merchants/queries";
import { TransactionForm } from "@/features/finances/transactions/transaction-form";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Add transaction" };

export default async function NewTransactionPage() {
  const user = await requireUser();
  const [categories, merchants, { dateFormat }] = await Promise.all([
    getCategoryOptions(user.id),
    getMerchantOptions(user.id),
    getPreferences(user.id),
  ]);
  return (
    <>
      <PageHeader title="Add transaction" />
      <TransactionForm
        transaction={null}
        categories={categories}
        merchants={merchants}
        dateFormat={dateFormat}
      />
    </>
  );
}
