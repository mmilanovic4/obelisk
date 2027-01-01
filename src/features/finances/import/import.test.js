import assert from "node:assert/strict";
import { test } from "node:test";

import { findDuplicates } from "@/features/finances/import/duplicates";
import { parseImport } from "@/features/finances/import/parse";
import { MAX_IMPORT_TRANSACTIONS } from "@/features/finances/transactions/schema";

const row = (values) => ({
  date: "2026-12-05",
  type: "expense",
  amount: "1890.50",
  currency: "RSD",
  category: "groceries",
  ...values,
});

const parse = (...transactions) => parseImport(JSON.stringify({ transactions }));

const issuesOf = (...transactions) => {
  const result = parse(...transactions);
  return result.ok ? [] : result.issues;
};

test("accepts the documented format", () => {
  const { ok, transactions } = parse(
    row({ merchant: "Example Store", description: "Weekly shopping" }),
    row({ type: "income", amount: "500", currency: "EUR", category: "other-income" }),
    row({ refund: true }),
  );
  assert.ok(ok);
  const defaults = {
    date: "2026-12-05",
    type: "EXPENSE",
    isRefund: false,
    amount: "1890.50",
    currency: "RSD",
    category: "groceries",
    merchant: null,
    description: null,
  };
  assert.deepEqual(transactions, [
    { ...defaults, merchant: "Example Store", description: "Weekly shopping" },
    {
      ...defaults,
      type: "INCOME",
      amount: "500.00",
      currency: "EUR",
      category: "other-income",
    },
    { ...defaults, isRefund: true },
  ]);
});

test("missing values are reported and never filled in", () => {
  for (const field of ["date", "type", "amount", "currency", "category"]) {
    const [issue, ...others] = issuesOf(row({ [field]: undefined, merchant: "Shop" }));
    assert.equal(issue.path, `Transaction 1 (Shop) › ${field}`);
    assert.match(issue.message, /required/i);
    assert.deepEqual(others, []);
  }
});

test("invalid rows are reported with their number and field", () => {
  const invalid = [
    [{ amount: 1890.5 }, "amount", /in quotes/],
    [{ amount: "-5.00" }, "amount", /refund/],
    [{ amount: "0.00" }, "amount", /more than 0/],
    [{ amount: "1.005" }, "amount", /at most 2 decimals/],
    [{ amount: "1.890,50" }, "amount", /digits and a dot/],
    [{ currency: "USD" }, "currency", /RSD, EUR/],
    [{ currency: null }, "currency", /RSD, EUR/],
    [{ date: "2026-02-30" }, "date", /YYYY-MM-DD/],
    [{ type: "transfer" }, "type", /income/],
    [{ type: "income", refund: true }, "refund", /Only an expense/],
    [{ refund: "yes" }, "refund", /true or false/],
    [{ category: "Food & Drinks" }, "category", /lowercase/],
  ];
  for (const [values, field, message] of invalid) {
    const [issue, ...others] = issuesOf(row(), row(values));
    assert.equal(issue.path, `Transaction 2 › ${field}`);
    assert.match(issue.message, message);
    assert.deepEqual(others, [], field);
  }
});

test("all problems are reported at once, also unknown fields", () => {
  const issues = issuesOf(
    row({ type: "income", refund: true, currency: "USD" }),
    row({ exchangeRate: "117.2", merchant: "Shop" }),
  );
  assert.deepEqual(
    issues.map(({ path }) => path).toSorted(),
    ["Transaction 1 › currency", "Transaction 1 › refund", "Transaction 2 (Shop)"],
  );
});

test("text that is not an import is refused", () => {
  for (const text of ["", "{", "null", "[]", "5", "{}", '{"transactions":[]}']) {
    assert.equal(parseImport(text).ok, false, text);
  }
  assert.equal(parse(null, "x", 5).ok, false);
  const many = Array(MAX_IMPORT_TRANSACTIONS).fill(row());
  assert.equal(parse(...many).ok, true);
  assert.match(issuesOf(...many, row())[0].message, /Split it/);
});

const saved = (values) => ({
  date: "2026-12-05",
  type: "EXPENSE",
  isRefund: false,
  currency: "RSD",
  amount: "300.00",
  merchant: "Example Café",
  ...values,
});

test("a duplicate has the same facts and no other merchant", () => {
  const find = (values) => findDuplicates([saved(values)], [saved()])[0];
  assert.equal(find({}), "saved");
  assert.equal(find({ merchant: "  example   CAFÉ" }), "saved");
  assert.equal(find({ merchant: null }), "saved");
  for (const values of [
    { merchant: "Other Café" },
    { date: "2026-12-06" },
    { amount: "300.01" },
    { currency: "EUR" },
    { isRefund: true },
    { type: "INCOME" },
  ]) {
    assert.equal(find(values), null, JSON.stringify(values));
  }
});

test("a saved transaction stands for one row only", () => {
  const coffee = () => saved();
  assert.deepEqual(findDuplicates([coffee(), coffee()], [coffee()]), ["saved", "import"]);
  assert.deepEqual(findDuplicates([coffee(), coffee()], [coffee(), coffee()]), [
    "saved",
    "saved",
  ]);
  // The row with the same merchant goes first, wherever it is.
  const unnamed = saved({ merchant: null });
  assert.deepEqual(findDuplicates([unnamed, coffee()], [coffee()]), [null, "saved"]);
});
