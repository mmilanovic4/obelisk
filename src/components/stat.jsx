import { cn } from "@/lib/utils";

/** A row of cards. Its children are `Stat`. */
export function StatList({ label, children }) {
  return (
    <dl aria-label={label} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {children}
    </dl>
  );
}

/**
 * `info` is an `InfoPopover` that explains the label. The icon is decorative, so the text
 * has to tell whatever its color does. `children` go to the bottom.
 */
export function Stat({ label, info, icon: Icon, iconClassName, value, note, children }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2">
      <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {label}
        {info}
        {Icon && (
          <Icon
            aria-hidden="true"
            className={cn(
              // Next to the first line of a label that needs two.
              "ml-auto size-4 shrink-0 self-start text-muted-foreground",
              iconClassName,
            )}
          />
        )}
      </dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground tabular-nums">{note}</dd>}
      {children && <dd>{children}</dd>}
    </div>
  );
}
