import assert from "node:assert/strict";
import { test } from "node:test";

import {
  absolute,
  addAmounts,
  compareAmounts,
  findAmountProblem,
  formatChange,
  formatMoney,
  isNegative,
  parseAmount,
  subtractAmounts,
  toAmount,
  toHundredths,
  toRatio,
} from "@/features/finances/money";

test("amounts are added without rounding errors", () => {
  assert.equal(addAmounts("0.10", "0.20"), "0.30");
  assert.equal(addAmounts(...Array(1000).fill("0.01")), "10.00");
  // Number would already be off by one here.
  assert.equal(addAmounts("999999999999.99", "99999999999999.99"), "100999999999999.98");
  assert.equal(addAmounts(), "0.00");
  assert.equal(subtractAmounts("100.00", "250.55"), "-150.55");
  assert.equal(subtractAmounts("0.05", "0.10"), "-0.05");
});

test("amounts survive the conversion in both directions", () => {
  for (const amount of ["0.00", "0.01", "-0.01", "10.50", "-1234.00", "999999999999.99"]) {
    assert.equal(toAmount(toHundredths(amount)), amount);
  }
  assert.equal(toHundredths("7"), 700n);
  assert.equal(toHundredths("7.5"), 750n);
  for (const text of ["", "1.234", "1,5", "1e3", "NaN", "abc", " 1", ".5"]) {
    assert.throws(() => toHundredths(text), TypeError);
  }
});

test("amounts are compared by value", () => {
  const amounts = ["9.00", "10.00", "-5.00", "9.50"];
  assert.deepEqual(amounts.toSorted(compareAmounts), ["-5.00", "9.00", "9.50", "10.00"]);
  assert.equal(compareAmounts("1.00", "1.00"), 0);
  assert.equal(isNegative("-0.01"), true);
  assert.equal(isNegative("0.00"), false);
  assert.equal(absolute("-0.05"), "0.05");
  assert.equal(absolute("12.00"), "12.00");
  assert.equal(toRatio("25.00", "100.00"), 0.25);
});

test("only exact positive amounts are accepted", () => {
  for (const text of ["1", "1100.00", "0.01", "12.5", "999999999999.99"]) {
    assert.equal(findAmountProblem(text, "RSD"), null, text);
  }
  const problems = [
    [["0", "0.00"], /more than 0/],
    [["-5", "-5.00", "−5"], /always positive/],
    [["1.234", "0.001", "5.000"], /at most 2 decimals/],
    [["1000000000000", "1000000000000.00"], /too large/],
    [
      ["", " 1", "1,5", "1,100.00", "1 100", "1e3", "01", ".5", "5.", "+5", "NaN", "٣"],
      /digits and a dot/,
    ],
  ];
  for (const [texts, message] of problems) {
    for (const text of texts) assert.match(findAmountProblem(text, "EUR"), message, text);
  }
});

test("typed amounts are never guessed", () => {
  assert.equal(parseAmount(" 1890,5 "), "1890.50");
  assert.equal(parseAmount("1890.50"), "1890.50");
  assert.equal(parseAmount("007"), "7.00");
  // In Serbia the first one is a thousand, in the United States the second one is.
  for (const text of ["1.234", "1,234", "1.234,56", "1,234.56", "1 234", "", "-5", "5."]) {
    assert.equal(parseAmount(text), null, text);
  }
});

test("money is shown in full, with its currency", () => {
  assert.equal(formatMoney("1890.50", "RSD"), "1,890.50\u00a0RSD");
  assert.equal(formatMoney("999999999999.99", "EUR"), "999,999,999,999.99\u00a0EUR");
  assert.equal(formatMoney("-0.05", "EUR"), "-0.05\u00a0EUR");
  assert.equal(formatChange("1890.50"), "+1,890.50");
  assert.equal(formatChange("-5.00"), "-5.00");
  assert.equal(formatChange("0.00"), "0.00");
  // Written to the database directly, in a currency that is not offered.
  assert.equal(formatMoney("1.00", "USD"), "1.00\u00a0USD");
});
