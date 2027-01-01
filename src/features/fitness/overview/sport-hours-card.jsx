import { formatShare, rankSports } from "@/features/fitness/overview/sport-hours";
import { SportBar, SportIcon } from "@/features/fitness/sport-icon";
import { formatCount, formatTotalDuration } from "@/lib/format-total";

/** On a narrow screen the bar has a line of its own below the texts. */
function SportRow({ sport }) {
  const { name, duration, share, length } = sport;
  return (
    <li className="col-span-full grid grid-cols-subgrid items-center gap-y-1.5">
      <div className="flex min-w-0 items-center gap-2">
        <SportIcon sport={sport} />
        <span className="min-w-0 break-words">{name}</span>
      </div>
      <div className="order-last col-span-full md:order-none md:col-span-1">
        <SportBar sport={sport} length={length ?? 0} />
      </div>
      <div className="text-right tabular-nums">
        {share === null ? (
          <span className="text-muted-foreground">Not recorded</span>
        ) : (
          <>
            <span className="font-medium">{formatTotalDuration(duration.sum)}</span>{" "}
            <span className="text-muted-foreground">· {formatShare(share)}</span>
          </>
        )}
      </div>
    </li>
  );
}

/** The time spent on each sport in one year, from `listSportTotals`. */
export function SportHoursCard({ year, sports: totals }) {
  const { total, count, known, sports } = rankSports(totals);
  return (
    <section
      aria-labelledby="sport-hours"
      className="flex flex-col gap-3 rounded-lg border bg-card p-3 text-sm"
    >
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h3 id="sport-hours" className="font-medium">
            Hours per sport{" "}
            <span className="font-normal text-muted-foreground tabular-nums">· {year}</span>
          </h3>
          {total !== null && (
            <p className="font-semibold tabular-nums">
              <span className="sr-only">Total: </span>
              {formatTotalDuration(total)}
            </p>
          )}
        </div>
        {known > 0 && known < count && (
          <p className="text-xs text-muted-foreground tabular-nums">
            From {formatCount(known)} of {formatCount(count)} activities
          </p>
        )}
      </div>
      {sports.length ? (
        <ul className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-3 md:grid-cols-[fit-content(16rem)_minmax(0,1fr)_auto]">
          {sports.map((sport) => (
            <SportRow key={sport.id} sport={sport} />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">No activities in {year}.</p>
      )}
    </section>
  );
}
