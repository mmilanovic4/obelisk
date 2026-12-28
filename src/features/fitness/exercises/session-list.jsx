import { TextLink } from "@/components/text-link";
import { getSetTotals } from "@/features/fitness/exercises/metrics";
import { SetList } from "@/features/fitness/set-list";
import { formatDate, formatWeekday } from "@/lib/datetime";
import { formatCount, formatTotalWeight } from "@/lib/format-total";

function Fact({ label, value }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

/** One card for each activity. An activity can contain the exercise more than once. */
export function SessionList({ sessions, preferences }) {
  const { dateFormat, measurementSystem } = preferences;
  return (
    <ol className="flex flex-col gap-3">
      {sessions.map((session) => {
        const { reps, volume } = getSetTotals(session.sets);
        return (
          <li
            key={session.id}
            className="flex flex-col gap-3 rounded-lg border bg-card p-4"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h3 className="min-w-0 font-medium break-words">
                <TextLink href={`/fitness/activities/${session.id}`}>
                  <span className="tabular-nums">
                    {formatDate(session.date, dateFormat)}
                  </span>{" "}
                  <span className="font-normal text-muted-foreground">
                    {formatWeekday(session.date)}
                  </span>{" "}
                  · {session.name}
                </TextLink>
              </h3>
              <dl className="flex flex-wrap gap-x-4 text-sm tabular-nums">
                <Fact label="Reps" value={reps === null ? "–" : formatCount(reps)} />
                <Fact
                  label="Volume"
                  value={
                    volume === null ? "–" : formatTotalWeight(volume, measurementSystem)
                  }
                />
              </dl>
            </div>
            {session.entries.map((entry) => (
              <div key={entry.id} className="flex flex-col gap-2 empty:hidden">
                <SetList sets={entry.sets} measurementSystem={measurementSystem} />
                {entry.notes && (
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                    {entry.notes}
                  </p>
                )}
              </div>
            ))}
          </li>
        );
      })}
    </ol>
  );
}
