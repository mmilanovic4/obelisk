import { CalendarCheckIcon, Clock3Icon, FlameIcon, TrophyIcon } from "lucide-react";

import { Stat, StatList } from "@/components/stat";
import { formatDate, formatMonth } from "@/lib/datetime";
import { formatDays } from "@/lib/format-total";

function DateRange({ from, to, dateFormat }) {
  // A narrow card breaks between the dates, not within one.
  const [start, end] = [from, to].map((date) => (
    <span key={date} className="whitespace-nowrap">
      {formatDate(date, dateFormat)}
    </span>
  ));
  return from === to ? (
    start
  ) : (
    <>
      {start} – {end}
    </>
  );
}

/** The share of the days so far, from the same two numbers as the value of the card. */
function ActiveDaysBar({ active, elapsed }) {
  return (
    <div
      role="meter"
      aria-label="Active days"
      aria-valuemin={0}
      aria-valuemax={elapsed}
      aria-valuenow={active}
      aria-valuetext={`${active} of ${elapsed} days`}
      // Forced colors would paint both parts the same.
      className="mt-1.5 mb-0.5 h-1 overflow-hidden rounded-full bg-secondary forced-color-adjust-none"
    >
      <div
        className="h-full rounded-full bg-activity"
        style={{ width: `${(active / elapsed) * 100}%` }}
      />
    </div>
  );
}

/** Shows the result of `getConsistency`. A dash means that there is no activity yet. */
export function ConsistencyStats({ consistency, dateFormat }) {
  const { current, longest, lastDate, daysSinceLast, month } = consistency;
  const range = (streak) => streak && <DateRange {...streak} dateFormat={dateFormat} />;
  return (
    <StatList label="Consistency">
      <Stat
        label="Current streak"
        icon={FlameIcon}
        iconClassName={current && "text-success"}
        value={formatDays(current?.days ?? 0)}
        note={range(current)}
      />
      <Stat
        label="Longest streak"
        icon={TrophyIcon}
        iconClassName={longest && "text-success"}
        value={formatDays(longest?.days ?? 0)}
        note={range(longest)}
      />
      <Stat
        label="Days since last activity"
        icon={Clock3Icon}
        value={lastDate ? formatDays(daysSinceLast) : "–"}
        note={lastDate ? formatDate(lastDate, dateFormat) : "No activities yet"}
      />
      <Stat
        label="Active days"
        icon={CalendarCheckIcon}
        iconClassName="text-activity"
        value={`${month.active} / ${month.elapsed}`}
        note={formatMonth(month.month)}
      >
        <ActiveDaysBar active={month.active} elapsed={month.elapsed} />
      </Stat>
    </StatList>
  );
}
