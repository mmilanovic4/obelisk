import { SegmentedNav } from "@/components/segmented-nav";
import { activitiesHref } from "@/features/fitness/activities/href";

const VIEWS = [
  { view: undefined, label: "List" },
  { view: "days", label: "Daily" },
  { view: "calendar", label: "Calendar" },
];

/**
 * Starts on the first page, but keeps everything else. That includes the period, which
 * the calendar does not use, and the month, which only the calendar uses.
 */
export function ViewToggle({ filters }) {
  return (
    <SegmentedNav
      label="View"
      items={VIEWS.map(({ view, label }) => ({
        label,
        href: activitiesHref({ ...filters, view, page: undefined }),
        isActive: filters.view === view,
      }))}
    />
  );
}
