import Link from "next/link";

import { activitiesHref } from "@/features/fitness/activities/href";
import { cn } from "@/lib/utils";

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
    <nav aria-label="View" className="flex w-fit rounded-lg border bg-card p-0.5">
      {VIEWS.map(({ view, label }) => {
        const isActive = filters.view === view;
        return (
          <Link
            key={label}
            href={activitiesHref({ ...filters, view, page: undefined })}
            scroll={false}
            aria-current={isActive ? "true" : undefined}
            className={cn(
              "rounded-md px-2.5 py-1 text-sm font-medium text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
              isActive && "bg-secondary text-secondary-foreground",
            )}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
