/** The values of the `FinanceType` enum, in the order in which they are shown. */
export const TYPES = {
  EXPENSE: { label: "Expense", plural: "Expenses" },
  INCOME: { label: "Income", plural: "Income" },
};

/**
 * What the user chooses from. A refund is an expense with `isRefund`, so it is not a type
 * of its own in the database.
 */
export const KINDS = {
  expense: { label: "Expense", plural: "Expenses", type: "EXPENSE", isRefund: false },
  income: { label: "Income", plural: "Income", type: "INCOME", isRefund: false },
  refund: { label: "Refund", plural: "Refunds", type: "EXPENSE", isRefund: true },
};

/** What a transaction is called in lists, which show its category as well. */
export const getTitle = ({ merchant, description }) =>
  merchant ?? description ?? "No details";

/** The key in `KINDS`. */
export const getKind = ({ type, isRefund }) =>
  isRefund ? "refund" : type === "INCOME" ? "income" : "expense";
