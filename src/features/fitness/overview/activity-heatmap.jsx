import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { LEVELS } from "@/features/fitness/overview/day-duration";
import { HeatmapGrid } from "@/features/fitness/overview/heatmap-grid";
import { HeatmapSquare } from "@/features/fitness/overview/heatmap-square";
import { overviewHref } from "@/features/fitness/overview/href";

/** `year` is null at the end of the range. */
function YearButton({ year, label, icon: Icon }) {
  if (!year) {
    return (
      <Button variant="outline" size="icon-sm" aria-label={label} disabled>
        <Icon />
      </Button>
    );
  }
  return (
    <Button asChild variant="outline" size="icon-sm">
      <Link href={overviewHref({ year })} scroll={false} aria-label={label}>
        <Icon />
      </Link>
    </Button>
  );
}

function LegendItem({ children, ...square }) {
  return (
    <li className="flex items-center gap-1">
      <HeatmapSquare {...square} />
      {children}
    </li>
  );
}

/** An unknown duration is only explained when the year has one. */
function Legend({ hasUnknown }) {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3 pt-1 pb-3 text-xs text-muted-foreground tabular-nums">
      <span id="heatmap-legend">Hours per day</span>
      <ul aria-labelledby="heatmap-legend" className="flex flex-wrap gap-x-3 gap-y-1.5">
        {LEVELS.map(({ from, label }) => (
          <LegendItem key={from} duration={from}>
            {label}
          </LegendItem>
        ))}
        {hasUnknown && <LegendItem duration={null}>Not recorded</LegendItem>}
        <LegendItem isFuture>Future</LegendItem>
      </ul>
    </div>
  );
}

/**
 * Shows the year from `resolveYear`. `days` are all days with an activity, and `timezone`
 * is the one that `today` was found with.
 */
export function ActivityHeatmap({ calendar, days, today, timezone, dateFormat }) {
  const { year, previous, next, months, weeks } = calendar;
  const shown = days.filter(({ date }) => date.startsWith(`${year}-`));
  return (
    <section
      aria-labelledby="heatmap-year"
      className="overflow-hidden rounded-lg border bg-card"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2">
        <h3 id="heatmap-year" className="font-semibold tabular-nums">
          {year}
        </h3>
        <div className="flex gap-1.5">
          <YearButton year={previous} label="Previous year" icon={ChevronLeftIcon} />
          <YearButton year={next} label="Next year" icon={ChevronRightIcon} />
        </div>
      </div>
      <HeatmapGrid
        // Another year starts with its own position and selected day.
        key={year}
        year={year}
        months={months}
        weeks={weeks}
        days={shown}
        today={today}
        timezone={timezone}
        dateFormat={dateFormat}
      />
      <Legend
        hasUnknown={shown.some(
          ({ date, duration }) => date <= today && duration.sum === null,
        )}
      />
    </section>
  );
}
