"use client";

import { PageTitle } from "@/components/page-header";
import { Button } from "@/components/ui/button";

export function LoadError({ retry }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <PageTitle>Something went wrong</PageTitle>
      <p className="text-sm text-muted-foreground">
        The page could not be loaded. The database may be waking up or unreachable.
      </p>
      <Button variant="outline" onClick={() => retry()}>
        Try again
      </Button>
    </div>
  );
}
