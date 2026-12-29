import assert from "node:assert/strict";
import { test } from "node:test";

import { completeDate, completeTime, fitsDate, fitsTime } from "@/lib/datetime";
import { completeTyping, refuseLetters } from "@/lib/typing";

const complete = (input, previous) =>
  completeTyping(
    input,
    previous,
    (typed) => `${typed}+`,
    () => true,
  );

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

test("a date refuses more characters than it has", async () => {
  const toDate = (typed) => completeDate(typed, "DMY_DOT");
  const type = (previous, value) =>
    change(previous, value, (input) => completeTyping(input, previous, toDate, fitsDate));
  assert.deepEqual(await type("26.12.202", "26.12.2026|"), ["26.12.2026", 10]);
  assert.deepEqual(await type("26.12.2026", "26.12.20261|"), ["26.12.2026", 10]);
  assert.deepEqual(await type("26.12.2026", "266|.12.2026"), ["26.12.2026", 2]);
  assert.deepEqual((await type("26.12.2026", "26.12.2026.|"))[0], "26.12.2026");
  // Spaces around a pasted date do not count, but one that is too long is not cut off.
  assert.deepEqual((await type("", " 2026-12-26 |"))[0], "26.12.2026");
  assert.deepEqual(await type("", "26.12.20261|"), ["", 0]);
  // Something longer, such as a year from the calendar, can still be deleted.
  assert.deepEqual(await type("26.12.202612", "26.12.20261|"), ["26.12.20261", 11]);
});

test("a 24-hour time refuses more characters than it has with seconds", async () => {
  const type = (previous, value) =>
    change(previous, value, (input) =>
      completeTyping(input, previous, completeTime, fitsTime),
    );
  assert.deepEqual((await type("18:30", "18:301|"))[0], "18:30:1");
  assert.deepEqual(await type("18:30:1", "18:30:15|"), ["18:30:15", 8]);
  assert.deepEqual(await type("18:30:15", "18:30:155|"), ["18:30:15", 8]);
  assert.deepEqual(await type("18:30", "188|:30"), ["18:30", 2]);
  assert.deepEqual(await type("", "188:30|"), ["", 0]);
  assert.deepEqual(await type("", "123:45|"), ["", 0]);
  assert.deepEqual(await type("8:30", "1|8:30"), ["18:30", 1]);
  assert.deepEqual(await type("18:30", "18|30"), ["1830", 2]);
  assert.deepEqual(await type("1830", "18:|30"), ["18:30", 3]);
});
