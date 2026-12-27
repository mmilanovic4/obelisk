import { ChevronLeftIcon, ChevronRightIcon, FileJsonIcon, PlusIcon } from "lucide-react";

import { cookies } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { ActivityCalendar } from "@/features/fitness/activities/activity-calendar";
import { ActivityFiltersForm } from "@/features/fitness/activities/activity-filters";
import { ActivityStats } from "@/features/fitness/activities/activity-stats";
import { ActivityTable } from "@/features/fitness/activities/activity-table";
import { TIMEZONE_COOKIE } from "@/features/fitness/activities/config";
import { activitiesHref } from "@/features/fitness/activities/href";
import {
  readTimezone,
  resolveMonth,
  resolvePeriod,
} from "@/features/fitness/activities/period";
import {
  activityFiltersSchema,
  listActivities,
} from "@/features/fitness/activities/queries";
import { ViewToggle } from "@/features/fitness/activities/view-toggle";
import { getCatalogOptions } from "@/features/fitness/catalog/queries";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Activities" };

export default async function ActivitiesPage({ searchParams }) {
  const user = await requireUser();
  const filters = activityFiltersSchema.parse(await searchParams);
  const timezone = readTimezone((await cookies()).get(TIMEZONE_COOKIE)?.value);
  const calendar = filters.view === "calendar" ? resolveMonth(filters, timezone) : null;
  const range = calendar
    ? { from: calendar.from, to: calendar.to }
    : filters.period && resolvePeriod(filters.period, timezone);
  const [preferences, { sports, labels }, { totals, pageCount, days, activities }] =
    await Promise.all([
      getPreferences(user.id),
      getCatalogOptions(user.id, ["sports", "labels"]),
      listActivities(user.id, { ...filters, ...range }),
    ]);
  const { page, q, sport, label, period, from, to } = filters;
  const criteria = { q, sport, label, period, from, to };
  // An old link, or the last page after its activities were deleted.
  if (page > pageCount) redirect(activitiesHref({ ...filters, page: pageCount }));
  // The calendar does not use the period.
  const isFiltered = calendar
    ? !!(q || sport || label)
    : Object.values(criteria).some(Boolean);
  const isEmpty = totals.count === 0;
  // An empty month says nothing about the others, so the calendar never hides anything.
  const showControls = !!calendar || isFiltered || !isEmpty;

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

      <div className="flex flex-col gap-4">
        {showControls && <ViewToggle filters={filters} />}
        {showControls && (
          <ActivityFiltersForm
            key={JSON.stringify(criteria)}
            filters={filters}
            isFiltered={isFiltered}
            timezone={timezone}
            sports={sports}
            labels={labels}
            dateFormat={preferences.dateFormat}
          />
        )}

        {(calendar || !isEmpty) && (
          <ActivityStats
            totals={totals}
            measurementSystem={preferences.measurementSystem}
          />
        )}

        {calendar ? (
          <ActivityCalendar
            calendar={calendar}
            days={days}
            filters={filters}
            preferences={preferences}
          />
        ) : isEmpty ? (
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
          <ActivityTable days={days} activities={activities} preferences={preferences} />
        )}
      </div>

      {pageCount > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground tabular-nums">
            Page {page} of {pageCount}
          </p>
          <div className="flex gap-2">
            {page > 1 && (
              <Button asChild variant="outline">
                <Link href={activitiesHref({ ...filters, page: page - 1 })}>
                  <ChevronLeftIcon />
                  Previous
                </Link>
              </Button>
            )}
            {page < pageCount && (
              <Button asChild variant="outline">
                <Link href={activitiesHref({ ...filters, page: page + 1 })}>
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
