import assert from "node:assert/strict";
import { test } from "node:test";

import { completeTyping } from "@/lib/typing";

/** Changes `previous` into `value`, with the cursor at `|`. */
async function change(previous, value) {
  let cursor = value.indexOf("|");
  const input = {
    value: value.replace("|", ""),
    selectionStart: cursor,
    setSelectionRange: (start) => (cursor = start),
  };
  const text = completeTyping(input, previous, (typed) => `${typed}+`);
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
