"use client";

import { SegmentedNav } from "@/components/segmented-nav";
import { PERIODS } from "@/features/fitness/activities/config";
import { sendTimezone, useTimezone } from "@/features/fitness/activities/use-timezone";
import { exerciseHref } from "@/features/fitness/exercises/href";

const ITEMS = [[undefined, "All time"], ...Object.entries(PERIODS)];

/** `timezone` is the one the server used for this page. */
export function PeriodNav({ idExercise, period, timezone }) {
  useTimezone(timezone, !!period);
  return (
    <SegmentedNav
      label="Period"
      onNavigate={sendTimezone}
      items={ITEMS.map(([value, label]) => ({
        label,
        href: exerciseHref(idExercise, { period: value }),
        isActive: period === value,
      }))}
    />
  );
}
