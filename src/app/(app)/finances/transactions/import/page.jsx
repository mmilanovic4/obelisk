import { PageHeader } from "@/components/page-header";
import { ImportForm } from "@/features/finances/import/import-form";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Import transactions" };

export default async function ImportPage() {
  const user = await requireUser();
  const { dateFormat } = await getPreferences(user.id);
  return (
    <>
      <PageHeader title="Import transactions" />
      <ImportForm dateFormat={dateFormat} />
    </>
  );
}
