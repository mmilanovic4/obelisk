import { cookies } from "next/headers";

import { PageHeader } from "@/components/page-header";
import { TIMEZONE_COOKIE } from "@/features/fitness/activities/config";
import { getToday, readTimezone } from "@/features/fitness/activities/period";
import { ActivityHeatmap } from "@/features/fitness/overview/activity-heatmap";
import { getConsistency, resolveYear } from "@/features/fitness/overview/consistency";
import { ConsistencyStats } from "@/features/fitness/overview/consistency-stats";
import { listActiveDays, overviewSchema } from "@/features/fitness/overview/queries";
import { getPreferences } from "@/features/preferences/queries";
import { requireUser } from "@/lib/session";

export const metadata = { title: "Overview" };

export default async function OverviewPage({ searchParams }) {
  const user = await requireUser();
  const { year } = overviewSchema.parse(await searchParams);
  const timezone = readTimezone((await cookies()).get(TIMEZONE_COOKIE)?.value);
  const [{ dateFormat }, days] = await Promise.all([
    getPreferences(user.id),
    listActiveDays(user.id),
  ]);
  const today = getToday(timezone);
  const dates = days.map((day) => day.date);

  return (
    <>
      <PageHeader title="Overview" />

      <section aria-labelledby="consistency" className="flex flex-col gap-3">
        <div>
          <h2 id="consistency" className="font-medium">
            Consistency
          </h2>
          <p className="text-sm text-muted-foreground">
            A day is active when it has at least one activity of any sport.
          </p>
        </div>
        <ConsistencyStats
          consistency={getConsistency(dates, today)}
          dateFormat={dateFormat}
        />
        <ActivityHeatmap
          calendar={resolveYear(year, dates, today)}
          days={days}
          today={today}
          timezone={timezone}
          dateFormat={dateFormat}
        />
      </section>
    </>
  );
}
