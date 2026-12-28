import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Pagination } from "@/components/pagination";
import { Stat, StatList } from "@/components/stat";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { TIMEZONE_COOKIE } from "@/features/fitness/activities/config";
import { readTimezone, resolvePeriod } from "@/features/fitness/activities/period";
import { ExerciseCharts } from "@/features/fitness/exercises/exercise-charts";
import { exerciseHref } from "@/features/fitness/exercises/href";
import { PeriodNav } from "@/features/fitness/exercises/period-nav";
import { PersonalRecords } from "@/features/fitness/exercises/personal-records";
import {
  exerciseHistorySchema,
  getExerciseHistory,
} from "@/features/fitness/exercises/queries";
import { SessionList } from "@/features/fitness/exercises/session-list";
import { getPreferences } from "@/features/preferences/queries";
import { formatCount, formatTotalWeight } from "@/lib/format-total";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Exercise" };

export default async function ExercisePage({ params, searchParams }) {
  const user = await requireUser();
  const { id } = await params;
  const { period, page } = exerciseHistorySchema.parse(await searchParams);
  const timezone = readTimezone((await cookies()).get(TIMEZONE_COOKIE)?.value);
  const [preferences, history] = await Promise.all([
    getPreferences(user.id),
    getExerciseHistory(user.id, id, {
      ...(period && resolvePeriod(period, timezone)),
      page,
    }),
  ]);
  if (!history) notFound();
  const { exercise, hasHistory, records, totals, sessions, latest, pageCount } = history;
  // An old link, or the last page after its activities were deleted.
  if (page > pageCount) redirect(exerciseHref(id, { period, page: pageCount }));

  if (!hasHistory) {
    return (
      <>
        <PageHeader title={exercise.name} />
        <Empty className="border py-16">
          <EmptyHeader>
            <EmptyTitle>No training history yet</EmptyTitle>
            <EmptyDescription>
              It appears here once an activity contains this exercise.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      </>
    );
  }

  const { measurementSystem } = preferences;
  const { sets, weighted, reps, volume } = totals;
  return (
    <>
      <PageHeader title={exercise.name} />

      <section aria-labelledby="records" className="flex flex-col gap-3">
        <div>
          <h2 id="records" className="font-medium">
            Personal records
          </h2>
          <p className="text-sm text-muted-foreground">
            All-time bests, whatever period is selected below.
          </p>
        </div>
        <PersonalRecords records={records} preferences={preferences} />
      </section>

      <section aria-labelledby="history" className="flex flex-col gap-3">
        <h2 id="history" className="font-medium">
          Training history
        </h2>
        <PeriodNav idExercise={id} period={period} timezone={timezone} />
        <StatList label="Totals of the period">
          <Stat label="Sessions" value={formatCount(sessions.length)} />
          <Stat label="Sets" value={formatCount(sets)} />
          <Stat label="Repetitions" value={reps === null ? "–" : formatCount(reps)} />
          <Stat
            label="Training volume"
            value={volume === null ? "–" : formatTotalWeight(volume, measurementSystem)}
            note={
              weighted < sets &&
              (weighted === 0
                ? "No weight recorded"
                : `From ${formatCount(weighted)} of ${formatCount(sets)} sets`)
            }
          />
        </StatList>
        {sessions.length === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Not performed in this period</EmptyTitle>
              <EmptyDescription>Choose a longer period.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <>
            <ExerciseCharts sessions={sessions} preferences={preferences} />
            <SessionList sessions={latest} preferences={preferences} />
          </>
        )}
      </section>

      <Pagination
        page={page}
        pageCount={pageCount}
        hrefTo={(target) => exerciseHref(id, { period, page: target })}
      />
    </>
  );
}
