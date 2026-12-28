import { ESTIMATE_LABEL, EstimateInfo } from "@/features/fitness/exercises/estimate-info";
import { ProgressChart } from "@/features/fitness/exercises/progress-chart";
import {
  findBestEstimate,
  findHeaviestSet,
  getSetTotals,
  MAX_ESTIMATE_REPS,
} from "@/features/fitness/exercises/metrics";
import { formatReps, formatSet } from "@/features/fitness/set-list";
import { formatDate } from "@/lib/datetime";
import { formatTotalWeight } from "@/lib/format-total";
import { formatMeasurement, toRounded, unitSymbol } from "@/lib/units";

/**
 * The progress over `sessions`, which are in chronological order. A session without a
 * metric keeps its place, and its value stays empty.
 */
export function ExerciseCharts({ sessions, preferences }) {
  const { dateFormat, measurementSystem: system } = preferences;

  const weighted = sessions.filter(({ sets }) => findHeaviestSet(sets) !== null);
  if (weighted.length < 2) {
    return (
      <p className="rounded-lg border bg-card px-3 py-2 text-sm text-muted-foreground">
        The charts need two activities with a weight. This period has{" "}
        {weighted.length === 0 ? "none" : "only one"}.
      </p>
    );
  }

  /** `describe` returns the value in kg with its texts, or null. */
  const toPoints = (describe) =>
    sessions.map(({ id, date, name, sets }) => {
      const result = describe(sets);
      return {
        id,
        name,
        date: formatDate(date, dateFormat),
        value: result && toRounded("weight", result.kilograms, system),
        text: result?.text,
        detail: result?.detail,
      };
    });
  const unit = unitSymbol("weight", system);

  return (
    <div className="grid gap-3 lg:grid-cols-2">
      <ProgressChart
        type="bar"
        title="Training volume per activity"
        unit={unit}
        className="lg:col-span-2"
        points={toPoints((sets) => {
          const { volume, sets: count, reps } = getSetTotals(sets);
          return (
            volume === null ? null : {
              kilograms: volume,
              text: formatTotalWeight(volume, system),
              detail: `${count} ${count === 1 ? "set" : "sets"}, ${formatReps(reps)}`,
            }
          );
        })}
      />
      <ProgressChart
        type="line"
        title="Heaviest weight per activity"
        unit={unit}
        points={toPoints((sets) => {
          const set = findHeaviestSet(sets);
          return (
            set && {
              kilograms: set.weight,
              text: formatMeasurement("weight", set.weight, system),
              detail: formatReps(set.reps),
            }
          );
        })}
      />
      <ProgressChart
        type="line"
        title={ESTIMATE_LABEL}
        info={<EstimateInfo />}
        unit={unit}
        requirement={`It takes a weight and 1–${MAX_ESTIMATE_REPS} reps.`}
        points={toPoints((sets) => {
          const best = findBestEstimate(sets);
          return (
            best && {
              kilograms: best.value,
              text: formatTotalWeight(best.value, system),
              detail: `From ${formatSet(best.set, system)}`,
            }
          );
        })}
      />
    </div>
  );
}
