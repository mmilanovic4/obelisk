import { PencilIcon } from "lucide-react";

import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { DeleteActivityButton } from "@/features/fitness/activities/delete-activity-button";
import { getActivity } from "@/features/fitness/activities/queries";
import { LabelList } from "@/features/fitness/label-badge";
import { getPreferences } from "@/features/preferences/queries";
import { formatDate, formatDuration, formatTime } from "@/lib/datetime";
import { requireUser } from "@/lib/session";
import { formatMeasurement } from "@/lib/units";

export const metadata = { title: "Activity" };

function Facts({ items }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3">
      {items.map(
        ([label, value]) =>
          value && (
            <div key={label}>
              <dt className="text-sm text-muted-foreground">{label}</dt>
              <dd className="font-medium break-words tabular-nums">{value}</dd>
            </div>
          ),
      )}
    </dl>
  );
}

export default async function ActivityPage({ params }) {
  const user = await requireUser();
  const { id } = await params;
  const [activity, preferences] = await Promise.all([
    getActivity(user.id, id),
    getPreferences(user.id),
  ]);
  if (!activity) notFound();

  const title = activity.name ?? activity.sport.name;
  const { measurementSystem, dateFormat, timeFormat } = preferences;

  const formatRange = (start, end) => {
    const from = start && formatTime(start, timeFormat);
    const to = end && formatTime(end, timeFormat);
    if (from && to) return `${from} – ${to}${end < start ? " (next day)" : ""}`;
    if (from) return `From ${from}`;
    return to && `Until ${to}`;
  };

  return (
    <>
      <PageHeader
        title={title}
        description={activity.name ? activity.sport.name : undefined}
      >
        <Button asChild variant="outline">
          <Link href={`/fitness/activities/${activity.id}/edit`}>
            <PencilIcon />
            Edit
          </Link>
        </Button>
        <DeleteActivityButton
          id={activity.id}
          revision={activity.revision}
          title={title}
        />
      </PageHeader>

      <LabelList labels={activity.labels} />

      <Facts
        items={[
          ["Date", formatDate(activity.date, dateFormat)],
          ["Time", formatRange(activity.startTime, activity.endTime)],
          [
            "Timezone",
            activity.startTime || activity.endTime ? (
              <span className="font-mono text-sm font-normal">{activity.timezone}</span>
            ) : null,
          ],
          ["Duration", activity.duration !== null && formatDuration(activity.duration)],
          [
            "Distance",
            activity.distance !== null &&
              formatMeasurement("distance", activity.distance, measurementSystem),
          ],
          ["Location", activity.location?.name ?? null],
        ]}
      />

      {activity.exercises.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-medium">Exercises</h2>
          <ol className="flex flex-col gap-3">
            {activity.exercises.map((item) => (
              <li key={item.id} className="flex flex-col gap-2 rounded-lg border bg-card p-4">
                <h3 className="font-medium">{item.exercise.name}</h3>
                {item.sets.length > 0 && (
                  <ol className="flex flex-wrap gap-2">
                    {item.sets.map((set) => (
                      <li
                        key={set.id}
                        className="rounded-md bg-muted px-2 py-1 text-sm tabular-nums"
                      >
                        {set.weight === null
                          ? `${set.reps} reps`
                          : `${formatMeasurement("weight", set.weight, measurementSystem)} × ${set.reps}`}
                      </li>
                    ))}
                  </ol>
                )}
                {item.notes && (
                  <p className="text-sm whitespace-pre-wrap text-muted-foreground">
                    {item.notes}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {activity.recordings.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="font-medium">Device recordings</h2>
          {activity.recordings.map((recording) => {
            return (
              <div
                key={recording.id}
                className="flex flex-col gap-4 rounded-lg border bg-card p-4"
              >
                <h3 className="font-medium">{recording.device.name}</h3>
                <Facts
                  items={[
                    [
                      "Date",
                      recording.otherDate && formatDate(recording.otherDate, dateFormat),
                    ],
                    ["Time", formatRange(recording.startTime, recording.endTime)],
                    [
                      "Duration",
                      recording.duration !== null && formatDuration(recording.duration),
                    ],
                    [
                      "Calories",
                      recording.calories !== null && `${recording.calories} kcal`,
                    ],
                    [
                      "Average heart rate",
                      recording.averageHeartRate !== null &&
                        `${recording.averageHeartRate} bpm`,
                    ],
                  ]}
                />
              </div>
            );
          })}
        </section>
      )}

      {activity.notes && (
        <section className="flex flex-col gap-2">
          <h2 className="font-medium">Notes</h2>
          <p className="max-w-prose whitespace-pre-wrap">{activity.notes}</p>
        </section>
      )}
    </>
  );
}
