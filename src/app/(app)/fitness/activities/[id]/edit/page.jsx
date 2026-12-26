import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { ActivityForm } from "@/features/fitness/activities/activity-form";
import { getActivity } from "@/features/fitness/activities/queries";
import { getCatalogOptions } from "@/features/fitness/catalog/queries";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Edit activity" };

export default async function EditActivityPage({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const [activity, options, preferences] = await Promise.all([
    getActivity(user.id, id),
    getCatalogOptions(user.id),
    getPreferences(user.id),
  ]);
  if (!activity) notFound();
  return (
    <>
      <PageHeader title={`Edit ${activity.name ?? activity.sport.name}`} />
      <ActivityForm activity={activity} options={options} preferences={preferences} />
    </>
  );
}
