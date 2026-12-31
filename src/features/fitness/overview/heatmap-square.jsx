import { getLevel } from "@/features/fitness/overview/day-duration";
import { cn } from "@/lib/utils";

/** One for each of the `LEVELS`. */
const COLORS = ["bg-secondary", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4"];

/**
 * One day. `duration` is in seconds, and null for activities without one: those have an
 * outline but no color. Decorative: always tell the duration as well.
 */
export function HeatmapSquare({ duration, isFuture, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        // Forced colors would paint every day the same.
        "block size-3.5 rounded-[3px] forced-color-adjust-none",
        isFuture
          ? "border border-dashed border-input/60"
          : duration === null
            ? "border border-activity"
            : COLORS[getLevel(duration)],
        className,
      )}
    />
  );
}
