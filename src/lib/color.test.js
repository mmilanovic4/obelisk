import assert from "node:assert/strict";
import { test } from "node:test";

import { hexToHsl, hslToHex, parseHex } from "@/lib/color";

test("reads HEX values the way people type them", () => {
  for (const text of ["#ef4444", "EF4444", " #EF4444 "]) {
    assert.equal(parseHex(text), "#EF4444");
  }
  assert.equal(parseHex("#0af"), "#00AAFF");
  for (const text of ["", "#", "#EF44", "#EF44444", "#GG0000", "red"]) {
    assert.equal(parseHex(text), null);
  }
});

test("colors survive the conversion to hue, saturation and lightness", () => {
  const levels = ["00", "01", "3F", "80", "C5", "FE", "FF"];
  for (const red of levels) {
    for (const green of levels) {
      for (const blue of levels) {
        const hex = `#${red}${green}${blue}`;
        assert.equal(hslToHex(hexToHsl(hex)), hex);
      }
    }
  }
  assert.deepEqual(hexToHsl("#0000FF"), { hue: 240, saturation: 100, lightness: 50 });
});
