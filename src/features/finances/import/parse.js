import { importSchema } from "@/features/finances/transactions/schema";

const TYPES = { expense: "EXPENSE", income: "INCOME" };

/** Checks everything that does not depend on the database or on today's date. */
export function parseImport(text) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    const message = "This is not valid JSON. Copy the whole object, from { to }.";
    return { ok: false, issues: [{ path: "", message }] };
  }

  const result = importSchema.safeParse(json);
  if (!result.success) {
    const issues = result.error.issues.map(({ path, message }) => ({
      path: describePath(path.join("."), json),
      message,
    }));
    return { ok: false, issues };
  }
  const transactions = result.data.transactions.map(({ type, refund, ...row }) => ({
    ...row,
    type: TYPES[type],
    isRefund: refund ?? false,
  }));
  return { ok: true, transactions };
}

/** Turns "transactions.1.amount" into "Transaction 2 (Example Store) › amount". */
export function describePath(path, json) {
  const [list, index, ...field] = path.split(".");
  if (list !== "transactions" || index === undefined) return path;
  const row = json.transactions[index];
  const hint = [row?.merchant, row?.description].find(
    (value) => typeof value === "string" && value.trim(),
  );
  const name = `Transaction ${Number(index) + 1}${hint ? ` (${hint.trim().slice(0, 40)})` : ""}`;
  return [name, ...field].join(" › ");
}
