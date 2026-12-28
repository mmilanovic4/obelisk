import {
  formatCount,
  formatTotalCalories,
  formatTotalDistance,
  formatTotalDuration,
} from "@/lib/format-total";

function Stat({ label, value, note }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2">
      <dt className="text-xs font-medium text-muted-foreground">{label}</dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground tabular-nums">{note}</dd>}
    </div>
  );
}

/** Totals of all matching activities. A dash means that nothing was recorded, not zero. */
export function ActivityStats({ totals, measurementSystem }) {
  const { count } = totals;
  const value = ({ sum }, format) => (sum === null ? "–" : format(sum));
  const note = ({ known }) =>
    known < count &&
    (known === 0
      ? "Not recorded"
      : `From ${formatCount(known)} of ${formatCount(count)} activities`);
  const stats = [
    { label: "Activities", value: formatCount(count) },
    {
      label: "Duration",
      value: value(totals.duration, formatTotalDuration),
      note: note(totals.duration),
    },
    {
      label: "Calories",
      value: value(totals.calories, formatTotalCalories),
      note: note(totals.calories),
    },
    {
      // Without a note, because many sports have no distance to record.
      label: "Distance",
      value: value(totals.distance, (sum) => formatTotalDistance(sum, measurementSystem)),
    },
  ];
  return (
    <dl aria-label="Totals" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {stats.map((stat) => (
        <Stat key={stat.label} {...stat} />
      ))}
    </dl>
  );
}
