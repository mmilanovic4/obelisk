import { PageHeader } from "@/components/page-header";
import { ImportForm } from "@/features/fitness/import/import-form";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Import activities" };

export default async function ImportPage() {
  const user = await requireUser();
  return (
    <>
      <PageHeader title="Import activities" />
      <ImportForm preferences={await getPreferences(user.id)} />
    </>
  );
}
