import { cn } from "@/lib/utils";

/** Numbers of activities with a color of their own. The last one includes any above it. */
export const LEVELS = [1, 2, 3, 4];

const COLORS = ["bg-secondary", "bg-heat-1", "bg-heat-2", "bg-heat-3", "bg-heat-4"];

/** One day. Decorative: always tell the number of activities as well. */
export function HeatmapSquare({ count, isFuture, className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        // Forced colors would paint every day the same.
        "block size-3.5 rounded-[3px] forced-color-adjust-none",
        isFuture
          ? "border border-dashed border-input/60"
          : COLORS[Math.min(count, LEVELS.at(-1))],
        className,
      )}
    />
  );
}
