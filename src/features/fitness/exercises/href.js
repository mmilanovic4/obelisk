import { withParams } from "@/lib/href";

/** The address of the Exercises page. Without a `page` it opens the first one. */
export const exercisesHref = (filters) => withParams("/fitness/exercises", filters);

/** The history of one exercise. */
export const exerciseHref = (id, filters = {}) =>
  withParams(`/fitness/exercises/${id}`, filters);
