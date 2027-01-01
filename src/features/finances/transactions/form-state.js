import { getKind, KINDS } from "@/features/finances/config";
import { parseAmount } from "@/features/finances/money";
import { formatDate } from "@/lib/datetime";

/*
 * The form keeps what the user typed as text. The date is already an ISO string, or null
 * when its text is not a date (see DateInput).
 */

export const toFormState = (transaction) => ({
  kind: transaction ? getKind(transaction) : "expense",
  date: transaction?.date ?? "",
  amount: transaction?.amount ?? "",
  // Never suggested, because a wrong currency looks like a right amount.
  currency: transaction?.currency ?? "",
  idCategory: transaction?.category.id ?? "",
  idMerchant: transaction?.idMerchant ?? null,
  description: transaction?.description ?? "",
});

/** Another kind can need another category. The chosen one stays if it still fits. */
export function changeKind(state, kind, categories) {
  const category = categories.find(({ id }) => id === state.idCategory);
  const fits = category?.type === KINDS[kind].type;
  return { ...state, kind, idCategory: fits ? state.idCategory : "" };
}

/**
 * Converts the form to the server's input. What was left out or cannot be read is
 * reported here; all other rules are checked on the server.
 */
export function toTransactionInput(state, dateFormat) {
  const { kind, date, idCategory, idMerchant, currency, description } = state;
  const { type, isRefund } = KINDS[kind];
  const amount = parseAmount(state.amount);
  const issues = [
    !date && {
      path: "date",
      message: `Enter a date such as ${formatDate("2026-12-26", dateFormat)}.`,
    },
    amount === null && {
      path: "amount",
      message:
        "Enter an amount such as 1100.00, with at most two decimals and no separators for thousands.",
    },
    !currency && { path: "currency", message: "Choose a currency." },
    !idCategory && { path: "idCategory", message: "Choose a category." },
  ].filter(Boolean);
  const input = {
    type,
    isRefund,
    date,
    amount,
    currency,
    idCategory,
    idMerchant,
    description,
  };
  return { input, issues };
}
