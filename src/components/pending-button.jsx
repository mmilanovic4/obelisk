import { LoaderCircleIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * A button that cannot be pressed again while its action runs. The spinner covers
 * the label, so the button keeps its size and its name.
 */
export function PendingButton({ isPending, disabled, className, children, ...props }) {
  return (
    <Button
      {...props}
      className={cn("relative", className)}
      aria-busy={isPending}
      disabled={disabled || isPending}
    >
      <span className={cn("flex items-center gap-1.5", isPending && "opacity-0")}>
        {children}
      </span>
      {isPending && <LoaderCircleIcon className="absolute animate-spin" />}
    </Button>
  );
}
