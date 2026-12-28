import Link from "next/link";

import { cn } from "@/lib/utils";

/** A link that looks like the text around it until it is pointed at. */
export function TextLink({ className, ...props }) {
  return (
    <Link
      className={cn(
        "rounded-sm underline-offset-4 outline-hidden hover:underline focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      {...props}
    />
  );
}
