import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { ActivityTable, DayLabel } from "@/features/fitness/activities/activity-table";
import { activitiesHref } from "@/features/fitness/activities/href";
import { SportDot, SportLabel } from "@/features/fitness/sport-icon";
import { formatDate, formatMonth, formatWeekday } from "@/lib/datetime";
import { cn } from "@/lib/utils";

/** As many as fit in a day: labels on a wide screen, dots in one line on a narrow one. */
const MAX_LABELS = 2;
const MAX_DOTS = 4;

function CalendarDay({ date, activities, isToday, isSelected, href, dateFormat }) {
  const sports = [
    ...new Map(activities.map(({ sport }) => [sport.slug, sport])).values(),
  ];
  const label = [
    `${formatWeekday(date)} ${formatDate(date, dateFormat)}`,
    isToday && "today",
    activities.length
      ? `${activities.length} ${activities.length === 1 ? "activity" : "activities"}`
      : "no activities",
    ...sports.map((sport) => sport.name),
  ];
  return (
    <Link
      href={href}
      scroll={false}
      // One request for each day of the month would be too many.
      prefetch={false}
      aria-label={label.filter(Boolean).join(", ")}
      aria-current={isSelected ? "true" : undefined}
      className={cn(
        "flex h-13 flex-col gap-1 p-1 outline-hidden focus-visible:inset-ring-2 focus-visible:inset-ring-ring lg:h-20",
        isSelected ? "bg-secondary" : "hover:bg-muted/60",
      )}
    >
      <span className="flex items-center justify-between text-xs tabular-nums">
        <span
          className={cn(
            "flex h-6 items-center",
            isSelected && "font-semibold",
            isToday
              ? "w-6 justify-center rounded-full bg-primary font-semibold text-primary-foreground"
              : "pl-1",
          )}
        >
          {Number(date.slice(-2))}
        </span>
        {activities.length > MAX_LABELS && (
          <span className="pr-1 text-muted-foreground max-lg:hidden">
            +{activities.length - MAX_LABELS}
          </span>
        )}
      </span>
      <span className="flex gap-0.5 px-1 lg:hidden">
        {sports.slice(0, MAX_DOTS).map((sport) => (
          <SportDot key={sport.slug} sport={sport} />
        ))}
      </span>
      <span className="flex flex-col gap-0.5 max-lg:hidden">
        {activities.slice(0, MAX_LABELS).map(({ id, name, sport }) => (
          <SportLabel key={id} sport={sport}>
            {name ?? sport.name}
          </SportLabel>
        ))}
      </span>
    </Link>
  );
}

/** Shows the month from `resolveMonth` and, below it, the activities of one day. */
export function ActivityCalendar({ calendar, days, filters, preferences }) {
  const { month, previous, next, today, selected, weeks } = calendar;
  const { dateFormat } = preferences;
  const isFiltered = !!(filters.q || filters.sport || filters.label);
  const hrefTo = (target) =>
    activitiesHref({
      ...filters,
      month: undefined,
      day: undefined,
      page: undefined,
      ...target,
    });
  const byDate = new Map(days.map((day) => [day.date, day]));
  const selectedDay = byDate.get(selected);
  return (
    <>
      <section
        aria-labelledby="calendar-month"
        className="overflow-hidden rounded-lg border bg-card"
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <h2 id="calendar-month" className="font-semibold">
            {formatMonth(month)}
          </h2>
          <div className="flex gap-1.5">
            <Button asChild variant="outline" size="sm">
              <Link href={hrefTo()} scroll={false}>
                Today
              </Link>
            </Button>
            <Button asChild variant="outline" size="icon-sm">
              <Link
                href={hrefTo({ month: previous })}
                scroll={false}
                aria-label="Previous month"
              >
                <ChevronLeftIcon />
              </Link>
            </Button>
            <Button asChild variant="outline" size="icon-sm">
              <Link href={hrefTo({ month: next })} scroll={false} aria-label="Next month">
                <ChevronRightIcon />
              </Link>
            </Button>
          </div>
        </div>
        <table className="w-full table-fixed">
          <thead>
            <tr>
              {/* The second week is always complete. */}
              {weeks[1].map((date) => (
                <th
                  key={date}
                  scope="col"
                  className="px-2 pb-1 text-left text-xs font-medium text-muted-foreground"
                >
                  {formatWeekday(date)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week, index) => (
              <tr key={index} className="border-t">
                {week.map((date, place) => (
                  <td
                    key={place}
                    className={cn("p-0 not-first:border-l", !date && "bg-muted/50")}
                  >
                    {date && (
                      <CalendarDay
                        date={date}
                        activities={byDate.get(date)?.activities ?? []}
                        isToday={date === today}
                        isSelected={date === selected}
                        href={hrefTo({ day: date })}
                        dateFormat={dateFormat}
                      />
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {selectedDay ? (
        <ActivityTable days={[selectedDay]} preferences={preferences} hideColumnNames />
      ) : (
        <div className="overflow-hidden rounded-lg border bg-card text-sm">
          {selected && (
            <p className="border-b bg-muted/50 px-3 py-1.5">
              <DayLabel date={selected} dateFormat={dateFormat} />
            </p>
          )}
          <p className="px-3 py-2 text-muted-foreground">
            {!selected
              ? "Select a day to see its activities."
              : isFiltered
                ? "No matching activities."
                : "No activities."}
          </p>
        </div>
      )}
    </>
  );
}
