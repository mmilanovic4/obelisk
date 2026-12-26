import { PageHeader } from "@/components/page-header";
import { ActivityForm } from "@/features/fitness/activities/activity-form";
import { getCatalogOptions } from "@/features/fitness/catalog/queries";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Add activity" };

export default async function NewActivityPage() {
  const user = await requireUser();
  const [options, preferences] = await Promise.all([
    getCatalogOptions(user.id),
    getPreferences(user.id),
  ]);
  return (
    <>
      <PageHeader title="Add activity" />
      <ActivityForm activity={null} options={options} preferences={preferences} />
    </>
  );
}
