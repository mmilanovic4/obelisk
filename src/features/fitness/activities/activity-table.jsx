import Link from "next/link";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { LabelList } from "@/features/fitness/label-badge";
import { SportIcon } from "@/features/fitness/sport-icon";
import { formatDate, formatDuration, formatWeekday } from "@/lib/datetime";
import {
  formatTotalCalories,
  formatTotalDistance,
  formatTotalDuration,
} from "@/lib/format-total";
import { formatMeasurement } from "@/lib/units";
import { cn } from "@/lib/utils";

/** Joins what was recorded. A narrow column breaks between the values, not within one. */
const joinValues = (values) =>
  values
    .filter((text) => text !== null)
    .map((text) => text.replaceAll(" ", "\u00a0"))
    .join("\u00a0· ");

const format = (value, formatter) => (value === null ? null : formatter(value));

function ActivityRow({ activity, preferences, showDate }) {
  const { sport, locationName, exerciseCount } = activity;
  return (
    <TableRow className="group relative cursor-pointer hover:bg-muted">
      <TableCell className="whitespace-normal">
        <div className="flex items-center gap-2.5">
          {/* As high as one line of text, so that the rows stay compact. */}
          <div className="-my-0.5">
            <SportIcon sport={sport} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <Link
                href={`/fitness/activities/${activity.id}`}
                className="font-medium after:absolute after:inset-0"
              >
                {[sport.name, activity.name].filter(Boolean).join(" - ")}
              </Link>
              <LabelList labels={activity.labels} className="max-sm:mb-1" />
            </div>
            {locationName && (
              <p className="text-muted-foreground group-hover:text-foreground/80">
                {locationName}
              </p>
            )}
          </div>
        </div>
      </TableCell>
      <TableCell className="whitespace-normal text-muted-foreground tabular-nums group-hover:text-foreground/80">
        {joinValues([
          exerciseCount > 0
            ? `${exerciseCount} ${exerciseCount === 1 ? "exercise" : "exercises"}`
            : null,
          format(activity.distance, (value) =>
            formatMeasurement("distance", value, preferences.measurementSystem),
          ),
          format(activity.duration, formatDuration),
        ])}
      </TableCell>
      {showDate && (
        <TableCell className="text-right tabular-nums">
          {formatDate(activity.date, preferences.dateFormat)}
        </TableCell>
      )}
    </TableRow>
  );
}

/** For example "26.12.2026 Sat". */
export function DayLabel({ date, dateFormat }) {
  return (
    <span className="font-medium tabular-nums">
      {formatDate(date, dateFormat)}{" "}
      <span className="font-normal text-muted-foreground">{formatWeekday(date)}</span>
    </span>
  );
}

function DayRow({ date, totals, preferences }) {
  return (
    <TableRow className="bg-muted/50 hover:bg-muted/50">
      <th scope="rowgroup" colSpan={2} className="px-3 py-1.5 text-left font-medium">
        <div className="flex flex-wrap justify-between gap-x-4 tabular-nums">
          <DayLabel date={date} dateFormat={preferences.dateFormat} />
          <span>
            {joinValues([
              format(totals.duration, formatTotalDuration),
              format(totals.calories, formatTotalCalories),
              format(totals.distance, (value) =>
                formatTotalDistance(value, preferences.measurementSystem),
              ),
            ])}
          </span>
        </div>
      </th>
    </TableRow>
  );
}

/**
 * Shows either `days`, each with its totals, or a flat list of `activities`. A single day
 * is its own heading, so there the column names can be left to screen readers.
 */
export function ActivityTable({ days, activities, preferences, hideColumnNames }) {
  const renderRows = (items) =>
    items.map((activity) => (
      <ActivityRow
        key={activity.id}
        activity={activity}
        preferences={preferences}
        showDate={!days}
      />
    ));
  return (
    // Columns are closer together on phones, so that names wrap less.
    <Table className="max-sm:[&_:is(th,td):not(:first-child)]:pl-1 max-sm:[&_:is(th,td):not(:last-child)]:pr-1">
      <TableHeader className={cn(hideColumnNames && "sr-only")}>
        <TableRow>
          <TableHead>Activity</TableHead>
          <TableHead>Details</TableHead>
          {!days && <TableHead className="text-right">Date</TableHead>}
        </TableRow>
      </TableHeader>
      {days ? (
        days.map(({ date, totals, activities: items }) => (
          <TableBody key={date} className="not-first-of-type:border-t">
            <DayRow date={date} totals={totals} preferences={preferences} />
            {renderRows(items)}
          </TableBody>
        ))
      ) : (
        <TableBody>{renderRows(activities)}</TableBody>
      )}
    </Table>
  );
}
