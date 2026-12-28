import { Stat, StatList } from "@/components/stat";
import { TextLink } from "@/components/text-link";
import { ESTIMATE_LABEL, EstimateInfo } from "@/features/fitness/exercises/estimate-info";
import { MAX_ESTIMATE_REPS } from "@/features/fitness/exercises/metrics";
import { formatReps, formatSet } from "@/features/fitness/set-list";
import { formatDate } from "@/lib/datetime";
import { formatTotalWeight } from "@/lib/format-total";
import { formatMeasurement } from "@/lib/units";

/** The best of all time. A dash means that no set allows the calculation. */
export function PersonalRecords({ records, preferences }) {
  const { dateFormat, measurementSystem: system } = preferences;
  const items = [
    {
      label: "Heaviest weight",
      record: records.heaviest,
      getValue: (set) => formatSet(set, system),
      missing: "No weight recorded",
    },
    {
      label: ESTIMATE_LABEL,
      info: <EstimateInfo />,
      record: records.estimate,
      getValue: ({ value }) => formatTotalWeight(value, system),
      getDetail: ({ set }) => `From ${formatSet(set, system)}`,
      missing: `Needs a weight and 1–${MAX_ESTIMATE_REPS} reps`,
    },
    {
      label: "Session volume",
      record: records.volume,
      getValue: (volume) => formatTotalWeight(volume, system),
      missing: "No weight recorded",
    },
    {
      label: "Most reps in a set",
      record: records.reps,
      getValue: ({ reps }) => formatReps(reps),
      getDetail: ({ weight }) =>
        weight !== null && `With ${formatMeasurement("weight", weight, system)}`,
      missing: "No sets recorded",
    },
  ];
  return (
    <StatList label="Personal records">
      {items.map(({ label, info, record, getValue, getDetail, missing }) => (
        <Stat
          key={label}
          label={label}
          info={info}
          value={record ? getValue(record.best) : "–"}
          note={
            record ? (
              <>
                {getDetail?.(record.best) && (
                  <span className="block">{getDetail(record.best)}</span>
                )}
                <TextLink
                  href={`/fitness/activities/${record.session.id}`}
                  className="block break-words"
                >
                  {formatDate(record.session.date, dateFormat)} · {record.session.name}
                </TextLink>
              </>
            ) : (
              missing
            )
          }
        />
      ))}
    </StatList>
  );
}
