import Link from "next/link";

import { cn } from "@/lib/utils";

/** Links to variants of the same page, which keeps its scroll position. */
export function SegmentedNav({ label, items, onNavigate }) {
  return (
    <nav aria-label={label} className="flex w-fit rounded-lg border bg-card p-0.5">
      {items.map((item) => (
        <Link
          key={item.label}
          href={item.href}
          scroll={false}
          onClick={onNavigate}
          aria-current={item.isActive ? "true" : undefined}
          className={cn(
            "rounded-md px-2.5 py-1 text-sm font-medium text-muted-foreground outline-hidden hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring",
            item.isActive && "bg-secondary text-secondary-foreground",
          )}
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
