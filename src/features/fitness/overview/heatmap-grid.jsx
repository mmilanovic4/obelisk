"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { activitiesHref } from "@/features/fitness/activities/href";
import { useTimezone } from "@/features/fitness/activities/use-timezone";
import { describeActivities } from "@/features/fitness/overview/day-duration";
import { HeatmapSquare } from "@/features/fitness/overview/heatmap-square";
import { formatDate, formatShortMonth, formatWeekday } from "@/lib/datetime";
import { cn } from "@/lib/utils";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];

/** How far each key moves through the days, which are in one list of whole weeks. */
const STEPS = { ArrowUp: -1, ArrowDown: 1, ArrowLeft: -7, ArrowRight: 7 };

/** The room kept to the right of today, so that a few future weeks are visible. */
const SCROLL_MARGIN = 48;

/** The lines of text that describe a day. */
function describeDay({ date, day, isToday, isFuture, dateFormat }) {
  return [
    [`${formatWeekday(date)} ${formatDate(date, dateFormat)}`, isToday && "today"]
      .filter(Boolean)
      .join(", "),
    isFuture ? "Future date" : day ? describeActivities(day) : "No activities",
    !isFuture && day?.sports.join(", "),
  ].filter(Boolean);
}

function HeatmapDay({ date, day, today, dateFormat, isTabStop, isOpen, onOpenChange }) {
  const isFuture = date > today;
  const lines = describeDay({ date, day, isToday: date === today, isFuture, dateFormat });
  const props = {
    "data-date": date,
    "aria-label": lines.join(", "),
    // One stop for the Tab key instead of hundreds. The arrow keys reach the others.
    tabIndex: isTabStop ? 0 : -1,
    // The padding belongs to the day, so there are no gaps between the targets.
    className:
      "block p-0.5 outline-hidden md:p-[1.5px] [&:focus-visible>span]:ring-2 [&:focus-visible>span]:ring-ring [&:focus-visible>span]:ring-offset-1 [&:focus-visible>span]:ring-offset-card",
    onFocus: () => onOpenChange(true),
    onBlur: () => onOpenChange(false),
    // A touch has no hover. It opens the day, or focuses one without activities.
    onPointerEnter: (event) => event.pointerType === "mouse" && onOpenChange(true),
    onPointerLeave: (event) => event.pointerType === "mouse" && onOpenChange(false),
  };
  const square = (
    <HeatmapSquare
      duration={day ? day.duration.sum : 0}
      isFuture={isFuture}
      className="size-5 md:size-3.5"
    />
  );
  return (
    <>
      {day && !isFuture ? (
        <Link
          href={activitiesHref({ view: "days", from: date, to: date })}
          // One request for each day of the year would be too many.
          prefetch={false}
          {...props}
        >
          {square}
        </Link>
      ) : (
        <span role="img" {...props}>
          {square}
        </span>
      )}
      {/* Only the open one exists, because hundreds would slow the page down. */}
      {isOpen && (
        <Tooltip open onOpenChange={onOpenChange}>
          <TooltipTrigger asChild>
            <span aria-hidden="true" className="pointer-events-none absolute inset-0" />
          </TooltipTrigger>
          <TooltipContent
            data-passive=""
            collisionPadding={16}
            className="flex-col items-start gap-0 tabular-nums"
          >
            {lines.map((line, index) => (
              <span key={line} className={cn(index === 0 && "font-medium")}>
                {line}
              </span>
            ))}
          </TooltipContent>
        </Tooltip>
      )}
    </>
  );
}

export function HeatmapGrid({ year, months, weeks, days, today, timezone, dateFormat }) {
  const places = weeks.flat();
  const [tabStop, setTabStop] = useState(
    places.includes(today) ? today : places.find(Boolean),
  );
  const [open, setOpen] = useState(null);
  const scroller = useRef(null);
  const byDate = new Map(days.map((day) => [day.date, day]));

  useTimezone(timezone, true);

  // On a narrow screen the year is wider than the page, so it opens on today.
  useEffect(() => {
    const box = scroller.current;
    const cell = box.querySelector(`[data-date="${today}"]`);
    if (!cell) return;
    const { right } = cell.getBoundingClientRect();
    box.scrollLeft += right + SCROLL_MARGIN - box.getBoundingClientRect().right;
  }, [today]);

  function moveFocus(event) {
    const index = places.indexOf(event.target.dataset?.date);
    if (index < 0 || event.altKey || event.ctrlKey || event.metaKey) return;
    let target = places[index + STEPS[event.key]];
    if (event.key === "Home" || event.key === "End") {
      const row = weeks.map((week) => week[index % 7]).filter(Boolean);
      target = row.at(event.key === "Home" ? 0 : -1);
    } else if (!(event.key in STEPS)) return;
    event.preventDefault();
    if (!target) return;
    setTabStop(target);
    scroller.current.querySelector(`[data-date="${target}"]`).focus();
  }

  return (
    <div ref={scroller} className="scroll-pl-12 overflow-x-auto pr-3 pb-2">
      <table
        role="grid"
        aria-label={`Activity duration in ${year}`}
        aria-readonly="true"
        onKeyDown={moveFocus}
        className="border-separate border-spacing-0"
      >
        <thead>
          <tr>
            {/* The names of the weekdays stay visible while the weeks scroll. One pixel
                further left, so that no edge of a day shows next to them. */}
            <td className="sticky -left-px z-10 bg-card" />
            {months.map(({ month, span }) => (
              <th
                key={month}
                scope="colgroup"
                colSpan={span}
                className="px-0.5 pb-1 text-left text-xs font-normal text-muted-foreground"
              >
                {formatShortMonth(month)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {WEEKDAYS.map((weekday) => (
            <tr key={weekday}>
              <th
                scope="row"
                className="sticky -left-px z-10 bg-card pr-1.5 pl-3 text-left text-xs leading-none font-normal text-muted-foreground"
              >
                {/* The second week is always complete. */}
                <span className={cn(weekday % 2 === 1 && "md:sr-only")}>
                  {formatWeekday(weeks[1][weekday])}
                </span>
              </th>
              {weeks.map((week, index) => {
                const date = week[weekday];
                return (
                  <td key={index} className="relative p-0">
                    {date && (
                      <HeatmapDay
                        date={date}
                        day={byDate.get(date)}
                        today={today}
                        dateFormat={dateFormat}
                        isTabStop={date === tabStop}
                        isOpen={date === open}
                        onOpenChange={(isOpen) =>
                          setOpen((current) =>
                            isOpen ? date : current === date ? null : current,
                          )
                        }
                      />
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
