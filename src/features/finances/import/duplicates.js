import { merchantKey } from "@/features/finances/merchant";

const sameFacts = (a, b) =>
  a.date === b.date &&
  a.type === b.type &&
  a.isRefund === b.isRefund &&
  a.currency === b.currency &&
  a.amount === b.amount;

const sameMerchant = (a, b) => merchantKey(a.merchant) === merchantKey(b.merchant);

/** A merchant that is missing on one side says nothing. */
const similarMerchant = (a, b) => !a.merchant || !b.merchant || sameMerchant(a, b);

/**
 * Finds the likely duplicates: "saved" for a row that is probably saved already, and
 * "import" for one that repeats an earlier row of the same import.
 *
 * Every saved transaction stands for one row only. If one coffee is saved and the import
 * has two equal ones, just the first is a duplicate of it.
 */
export function findDuplicates(rows, saved) {
  const unmatched = [...saved];
  const isSaved = new Set();
  // The same merchants find each other before the missing ones take what is left.
  for (const agree of [sameMerchant, similarMerchant]) {
    for (const row of rows) {
      if (isSaved.has(row)) continue;
      const match = unmatched.findIndex(
        (other) => sameFacts(row, other) && agree(row, other),
      );
      if (match === -1) continue;
      unmatched.splice(match, 1);
      isSaved.add(row);
    }
  }
  return rows.map((row, index) => {
    if (isSaved.has(row)) return "saved";
    const repeats = rows
      .slice(0, index)
      .some((other) => sameFacts(row, other) && similarMerchant(row, other));
    return repeats ? "import" : null;
  });
}
