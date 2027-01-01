import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  changeKind,
  toFormState,
  toTransactionInput,
} from "@/features/finances/transactions/form-state";
import { transactionInputSchema } from "@/features/finances/transactions/schema";

const idCategory = randomUUID();

const input = (values) => ({
  type: "EXPENSE",
  isRefund: false,
  date: "2026-12-05",
  amount: "1890.50",
  currency: "RSD",
  idCategory,
  idMerchant: null,
  description: "",
  ...values,
});

const issuePaths = (values) =>
  transactionInputSchema
    .safeParse(input(values))
    .error?.issues.map((issue) => issue.path.join("."));

test("a valid transaction is normalized", () => {
  const values = { amount: "7.5", description: "  Weekly shopping " };
  assert.deepEqual(transactionInputSchema.parse(input(values)), {
    ...input(),
    amount: "7.50",
    description: "Weekly shopping",
  });
  assert.equal(transactionInputSchema.parse(input({ description: " " })).description, null);
});

test("invalid values are refused and never corrected", () => {
  const invalid = {
    date: [undefined, null, "", "2026-02-30", "05.12.2026", "1899-12-31", "2026-12-05T10:00"],
    amount: [undefined, null, 1890.5, 0, "0.00", "-5.00", "1.999", "1,890.50", "NaN", ""],
    currency: [undefined, null, "", "rsd", "USD", "XXX", "din"],
    type: [undefined, "REFUND", "TRANSFER", "expense"],
    isRefund: [undefined, "true", null],
    idCategory: [undefined, "", "groceries"],
    idMerchant: [undefined, "", "Example Store"],
    description: ["a".repeat(501), "\u0000", 5],
  };
  for (const [field, values] of Object.entries(invalid)) {
    for (const value of values) {
      assert.deepEqual(issuePaths({ [field]: value }), [field], `${field}: ${value}`);
    }
  }
  assert.deepEqual(issuePaths({ type: "INCOME", isRefund: true }), ["isRefund"]);
  assert.deepEqual(issuePaths({ exchangeRate: "117" }), [""]);
  for (const value of [null, undefined, "x", []]) {
    assert.equal(transactionInputSchema.safeParse(value).success, false);
  }
});

test("the form maps its kinds to a type and a refund", () => {
  const state = { ...toFormState(null), date: "2026-12-05", amount: "1890,5" };
  const filled = { ...state, currency: "RSD", idCategory };
  const expected = {
    expense: ["EXPENSE", false],
    income: ["INCOME", false],
    refund: ["EXPENSE", true],
  };
  for (const [kind, [type, isRefund]] of Object.entries(expected)) {
    const result = toTransactionInput({ ...filled, kind }, "DMY_DOT");
    assert.deepEqual(result.issues, []);
    assert.deepEqual(result.input, input({ type, isRefund }));
    const saved = { ...input({ type, isRefund }), category: { id: idCategory } };
    assert.equal(toFormState(saved).kind, kind);
  }
});

test("the form suggests no currency, date or category", () => {
  const { issues } = toTransactionInput(toFormState(null), "DMY_DOT");
  assert.deepEqual(
    issues.map(({ path }) => path),
    ["date", "amount", "currency", "idCategory"],
  );
});

test("the category stays only while it fits the type", () => {
  const categories = [{ id: idCategory, type: "EXPENSE" }];
  const state = { ...toFormState(null), idCategory };
  assert.equal(changeKind(state, "refund", categories).idCategory, idCategory);
  assert.equal(changeKind(state, "income", categories).idCategory, "");
});
