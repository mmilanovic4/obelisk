import { Badge } from "@/components/ui/badge";
import { labelTextColor } from "@/features/fitness/label-color";
import { cn } from "@/lib/utils";

/** The name on a light tint of the label's color, cut off where the space ends. */
export function LabelBadge({ label }) {
  return (
    <Badge
      className="max-w-full rounded-full border-(--label-light)/30 bg-(--label)/15 text-(color:--label-light) dark:border-(--label-dark)/30 dark:bg-(--label)/20 dark:text-(color:--label-dark)"
      style={{
        "--label": label.color,
        "--label-light": labelTextColor(label.color, "light"),
        "--label-dark": labelTextColor(label.color, "dark"),
      }}
    >
      <span className="truncate">{label.name}</span>
    </Badge>
  );
}

/** The labels of one activity, or nothing if it has none. */
export function LabelList({ labels, className }) {
  if (!labels.length) return null;
  return (
    <ul aria-label="Labels" className={cn("flex min-w-0 flex-wrap gap-1", className)}>
      {labels.map((label) => (
        <li key={label.slug} className="flex max-w-full">
          <LabelBadge label={label} />
        </li>
      ))}
    </ul>
  );
}
