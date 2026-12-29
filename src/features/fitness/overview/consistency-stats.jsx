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

/** Shows the result of `getConsistency`. A dash means that there is no activity yet. */
export function ConsistencyStats({ consistency, dateFormat }) {
  const { current, longest, lastDate, daysSinceLast, month } = consistency;
  const range = (streak) => streak && <DateRange {...streak} dateFormat={dateFormat} />;
  return (
    <StatList label="Consistency">
      <Stat
        label="Current streak"
        value={formatDays(current?.days ?? 0)}
        note={range(current)}
      />
      <Stat
        label="Longest streak"
        value={formatDays(longest?.days ?? 0)}
        note={range(longest)}
      />
      <Stat
        label="Days since last activity"
        value={lastDate ? formatDays(daysSinceLast) : "–"}
        note={lastDate ? formatDate(lastDate, dateFormat) : "No activities yet"}
      />
      <Stat
        label="Active days"
        value={`${month.active} / ${month.elapsed}`}
        note={formatMonth(month.month)}
      />
    </StatList>
  );
}
