/** A row of cards. Its children are `Stat`. */
export function StatList({ label, children }) {
  return (
    <dl aria-label={label} className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {children}
    </dl>
  );
}

/** `info` is an `InfoPopover` that explains the label. */
export function Stat({ label, info, value, note }) {
  return (
    <div className="rounded-lg border bg-card px-3 py-2">
      <dt className="flex items-center gap-1 text-xs font-medium text-muted-foreground">
        {label}
        {info}
      </dt>
      <dd className="text-lg font-semibold tabular-nums">{value}</dd>
      {note && <dd className="text-xs text-muted-foreground tabular-nums">{note}</dd>}
    </div>
  );
}
