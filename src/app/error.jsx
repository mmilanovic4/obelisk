"use client";

import { LoadError } from "@/components/load-error";

/** Covers what the boundary in (app) cannot: its own layout and the sign-in pages. */
export default function ErrorPage({ retry }) {
  return (
    <main className="flex min-h-svh flex-col items-center justify-center p-6">
      <LoadError retry={retry} />
    </main>
  );
}
