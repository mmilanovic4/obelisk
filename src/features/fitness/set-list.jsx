import { formatMeasurement } from "@/lib/units";

export const formatReps = (reps) => `${reps} ${reps === 1 ? "rep" : "reps"}`;

/** "100 kg × 5", or "12 reps" without a weight. */
export const formatSet = ({ weight, reps }, system) =>
  weight === null
    ? formatReps(reps)
    : `${formatMeasurement("weight", weight, system)} × ${reps}`;

export function SetList({ sets, measurementSystem }) {
  if (!sets.length) return null;
  return (
    <ol className="flex flex-wrap gap-2">
      {sets.map((set) => (
        <li key={set.id} className="rounded-md bg-muted px-2 py-1 text-sm tabular-nums">
          {formatSet(set, measurementSystem)}
        </li>
      ))}
    </ol>
  );
}
