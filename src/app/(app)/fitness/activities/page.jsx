import { ChevronLeftIcon, ChevronRightIcon, FileJsonIcon, PlusIcon } from "lucide-react";

import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ActivityFiltersForm } from "@/features/fitness/activities/activity-filters";
import {
  activityFiltersSchema,
  listActivities,
} from "@/features/fitness/activities/queries";
import { getCatalogOptions } from "@/features/fitness/catalog/queries";
import { SportIcon } from "@/features/fitness/sport-icon";
import { getPreferences } from "@/features/preferences/queries";
import { formatDate, formatDuration } from "@/lib/datetime";
import { requireUser } from "@/lib/session";
import { formatMeasurement } from "@/lib/units";

export const metadata = { title: "Activities" };

function pageHref(filters, page) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, page })) {
    if (value) params.set(key, String(value));
  }
  return `/fitness/activities?${params}`;
}

export default async function ActivitiesPage({ searchParams }) {
  const user = await requireUser();
  const filters = activityFiltersSchema.parse(await searchParams);
  const [preferences, { sports }, { activities, total, pageCount }] = await Promise.all([
    getPreferences(user.id),
    getCatalogOptions(user.id, ["sports"]),
    listActivities(user.id, filters),
  ]);
  const { page, ...criteria } = filters;
  // An old link, or the last page after its activities were deleted.
  if (page > pageCount) redirect(pageHref(filters, pageCount));
  const isFiltered = Object.values(criteria).some(Boolean);

  return (
    <>
      <PageHeader title="Activities">
        <Button asChild variant="outline">
          <Link href="/fitness/activities/import">
            <FileJsonIcon />
            Import
          </Link>
        </Button>
        <Button asChild>
          <Link href="/fitness/activities/new">
            <PlusIcon />
            Add activity
          </Link>
        </Button>
      </PageHeader>

      {(total > 0 || isFiltered) && (
        <ActivityFiltersForm
          key={JSON.stringify(criteria)}
          filters={filters}
          sports={sports}
          dateFormat={preferences.dateFormat}
        />
      )}

      {activities.length === 0 ? (
        <Empty className="border py-16">
          <EmptyHeader>
            <EmptyTitle>{isFiltered ? "No matches" : "No activities yet"}</EmptyTitle>
            <EmptyDescription>
              {isFiltered
                ? "Change or clear the filters."
                : "Add an activity or import JSON from an AI assistant."}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Activity</TableHead>
              <TableHead>Details</TableHead>
              <TableHead className="text-right">Date</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {activities.map((activity) => {
              const { sport, locationName } = activity;
              const details = [
                activity.exerciseCount > 0 &&
                  `${activity.exerciseCount} ${activity.exerciseCount === 1 ? "exercise" : "exercises"}`,
                activity.distance !== null &&
                  formatMeasurement(
                    "distance",
                    activity.distance,
                    preferences.measurementSystem,
                  ),
                activity.duration !== null && formatDuration(activity.duration),
              ].filter(Boolean);
              return (
                <TableRow key={activity.id} className="relative">
                  <TableCell className="whitespace-normal">
                    <div className="flex gap-2.5">
                      {/* As high as one line of text, so that the rows stay compact. */}
                      <div className="-my-0.5">
                        <SportIcon sport={sport} />
                      </div>
                      <div className="min-w-0">
                        <Link
                          href={`/fitness/activities/${activity.id}`}
                          className="font-medium after:absolute after:inset-0"
                        >
                          {[sport.name, activity.name].filter(Boolean).join(" - ")}
                        </Link>
                        {locationName && (
                          <p className="text-muted-foreground">{locationName}</p>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="whitespace-normal text-muted-foreground tabular-nums">
                    {details.join(" · ")}
                  </TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatDate(activity.date, preferences.dateFormat)}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      {pageCount > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground tabular-nums">
            Page {page} of {pageCount} · {total} activities
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline">
                <Link href={pageHref(filters, page - 1)}>
                  <ChevronLeftIcon />
                  Previous
                </Link>
              </Button>
            )}
            {page < pageCount && (
              <Button asChild variant="outline">
                <Link href={pageHref(filters, page + 1)}>
                  Next
                  <ChevronRightIcon />
                </Link>
              </Button>
            )}
          </div>
        </nav>
      )}
    </>
  );
}
