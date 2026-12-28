"use client";

import { InfoIcon } from "lucide-react";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** Explains the text next to it. Not a tooltip, because those do not open by touch. */
export function InfoPopover({ label, children }) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        // The area to press is larger than the icon.
        className="relative shrink-0 rounded-sm text-muted-foreground outline-hidden after:absolute after:-inset-2.5 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
      >
        <InfoIcon className="size-3.5" />
      </PopoverTrigger>
      <PopoverContent collisionPadding={16} className="w-64 gap-1.5 p-3 text-xs">
        {children}
      </PopoverContent>
    </Popover>
  );
}
