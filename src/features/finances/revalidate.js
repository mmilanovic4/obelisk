import "server-only";

import { revalidatePath } from "next/cache";

/** Every change of a transaction, category or merchant can be visible on all of these pages. */
export function revalidateFinances() {
  revalidatePath("/finances/overview");
  revalidatePath("/finances/transactions");
  revalidatePath("/finances/categories");
  revalidatePath("/finances/merchants");
  revalidatePath("/(app)/finances/transactions/[id]/edit", "page");
}
