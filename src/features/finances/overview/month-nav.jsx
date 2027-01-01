"use client";

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import Link from "next/link";

import { Button } from "@/components/ui/button";
import { overviewHref } from "@/features/finances/href";
import { useTimezone } from "@/hooks/use-timezone";

function MonthButton({ month, currency, label, icon: Icon }) {
  if (!month) {
    return (
      <Button variant="outline" size="icon-sm" aria-label={label} disabled>
        <Icon />
      </Button>
    );
  }
  return (
    <Button asChild variant="outline" size="icon-sm">
      <Link href={overviewHref({ month, currency })} scroll={false} aria-label={label}>
        <Icon />
      </Link>
    </Button>
  );
}

/**
 * `currency` is the chosen one, if any. `timezone` is the one the server used for this
 * page, which always depends on which month it is.
 */
export function MonthNav({ previous, next, currency, timezone }) {
  useTimezone(timezone, true);
  return (
    <div className="flex gap-1">
      <MonthButton
        month={previous}
        currency={currency}
        label="Previous month"
        icon={ChevronLeftIcon}
      />
      <MonthButton
        month={next}
        currency={currency}
        label="Next month"
        icon={ChevronRightIcon}
      />
    </div>
  );
}
