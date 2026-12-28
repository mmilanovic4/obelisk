import { Stat } from "@/components/stat";
import { formatCount, formatTotalWeight } from "@/lib/format-total";

/* The totals from `getSetTotals`. A dash means that there is no value, not zero. */

const formatReps = (reps) => (reps === null ? "–" : formatCount(reps));
const formatVolume = (volume, system) =>
  volume === null ? "–" : formatTotalWeight(volume, system);

/** Three cards for a `StatList`. */
export function SetStats({ totals, measurementSystem, volumeLabel }) {
  const { sets, weighted, reps, volume } = totals;
  return (
    <>
      <Stat label="Sets" value={formatCount(sets)} />
      <Stat label="Repetitions" value={formatReps(reps)} />
      <Stat
        label={volumeLabel}
        value={formatVolume(volume, measurementSystem)}
        note={
          weighted < sets &&
          (weighted === 0
            ? "No weight recorded"
            : `From ${formatCount(weighted)} of ${formatCount(sets)} sets`)
        }
      />
    </>
  );
}

function Fact({ label, value }) {
  return (
    <div className="flex gap-1.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

/** One line for the head of a card. */
export function SetFacts({ totals, measurementSystem, showReps }) {
  return (
    <dl className="flex flex-wrap gap-x-4 text-sm tabular-nums">
      {showReps && <Fact label="Reps" value={formatReps(totals.reps)} />}
      <Fact label="Volume" value={formatVolume(totals.volume, measurementSystem)} />
    </dl>
  );
}
