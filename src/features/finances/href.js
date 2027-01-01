import { withParams } from "@/lib/href";

/** `params` can have a `month` such as "2026-12" and a `currency`. */
export const overviewHref = (params = {}) => withParams("/finances/overview", params);

/** Without a `page` it opens the first one. */
export const transactionsHref = (filters = {}) =>
  withParams("/finances/transactions", filters);

export const transactionHref = (id) => `/finances/transactions/${id}/edit`;
