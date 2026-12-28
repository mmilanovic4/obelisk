import { withParams } from "@/lib/href";

/** The address of the Activities page. Without a `page` it opens the first one. */
export const activitiesHref = (filters) => withParams("/fitness/activities", filters);
