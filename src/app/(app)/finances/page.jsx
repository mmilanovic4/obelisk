import { redirect } from "next/navigation";

import { overviewHref } from "@/features/finances/href";

export default function FinancesPage() {
  redirect(overviewHref());
}
