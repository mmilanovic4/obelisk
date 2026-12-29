import Link from "next/link";

import { PageTitle } from "@/components/page-header";
import { Button } from "@/components/ui/button";
import { HOME_PATH } from "@/lib/href";

export default function NotFound() {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-4 p-6">
      <PageTitle>Page not found</PageTitle>
      <Button asChild variant="outline">
        <Link href={HOME_PATH}>Go to overview</Link>
      </Button>
    </main>
  );
}
