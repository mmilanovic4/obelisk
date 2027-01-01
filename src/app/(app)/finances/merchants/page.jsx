import { PageHeader } from "@/components/page-header";
import { MerchantManager } from "@/features/finances/merchants/merchant-manager";
import { listMerchants } from "@/features/finances/merchants/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Merchants" };

export default async function MerchantsPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Merchants" />
      <MerchantManager merchants={await listMerchants(user.id)} />
    </>
  );
}
