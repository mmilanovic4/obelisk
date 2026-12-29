import assert from "node:assert/strict";
import { test } from "node:test";

import { completeTyping, refuseLetters } from "@/lib/typing";

const complete = (input, previous) =>
  completeTyping(input, previous, (typed) => `${typed}+`);

/** Changes `previous` into `value`, with the cursor at `|`. */
async function change(previous, value, handle = complete) {
  let cursor = value.indexOf("|");
  const input = {
    value: value.replace("|", ""),
    selectionStart: cursor,
    setSelectionRange: (start) => (cursor = start),
  };
  const text = handle(input, previous);
  await null;
  return [text, cursor];
}

test("completes only what is typed at the end", async () => {
  assert.deepEqual(await change("2", "26|"), ["26+", 2]);
  assert.deepEqual(await change("26.", "26|"), ["26", 2]);
  assert.deepEqual(await change("6.12.2026", "2|6.12.2026"), ["26.12.2026", 1]);
  assert.deepEqual(await change("26.12.2026", "|"), ["", 0]);
});

test("refuses letters and keeps the cursor in its place", async () => {
  assert.deepEqual(await change("", "a|"), ["", 0]);
  assert.deepEqual(await change("26.", "26.d|"), ["26.", 3]);
  assert.deepEqual(await change("26.12.2026", "26č|.12.2026"), ["26.12.2026", 2]);
  // Pasted over the selected month.
  assert.deepEqual(await change("26.12.2026", "26.Dec|.2026"), ["26.12.2026", 5]);
  assert.deepEqual(await change("", "6:30 PM|"), ["", 0]);
});

test("numbers refuse letters and stay as they are typed", async () => {
  const type = (previous, value) => change(previous, value, refuseLetters);
  assert.deepEqual(await type("82", "82,5|"), ["82,5", 4]);
  assert.deepEqual(await type("82.5", "82.|"), ["82.", 3]);
  assert.deepEqual(await type("82.5", "82k|.5"), ["82.5", 2]);
  assert.deepEqual(await type("", "5 km|"), ["", 0]);
  // Also in a whole number, where saving reports it: 15 would be another number.
  assert.deepEqual(await type("1,", "1,5|"), ["1,5", 3]);
});
