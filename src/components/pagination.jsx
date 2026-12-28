import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";

/** Shows nothing for a single page. `hrefTo` returns the address of a page. */
export function Pagination({ page, pageCount, hrefTo }) {
  if (pageCount <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-between gap-2">
      <p className="text-sm text-muted-foreground tabular-nums">
        Page {page} of {pageCount}
      </p>
      <div className="flex gap-2">
        {page > 1 && (
          <Button asChild variant="outline">
            <Link href={hrefTo(page - 1)}>
              <ChevronLeftIcon />
              Previous
            </Link>
          </Button>
        )}
        {page < pageCount && (
          <Button asChild variant="outline">
            <Link href={hrefTo(page + 1)}>
              Next
              <ChevronRightIcon />
            </Link>
          </Button>
        )}
      </div>
    </nav>
  );
}
