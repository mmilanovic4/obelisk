import { withParams } from "@/lib/href";

/** The address of the Overview page. Without a `year` it shows the current one. */
export const overviewHref = (filters) => withParams("/fitness/overview", filters);
