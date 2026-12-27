import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_COLOR, PRESET_COLORS } from "@/features/fitness/colors";
import { labelTextColor, TINT } from "@/features/fitness/label-color";
import { INITIAL_LABELS } from "@/features/fitness/labels";
import { contrast, mix } from "@/lib/color";

// --background, --card, --popover and --muted in globals.css.
const SURFACES = {
  light: ["#F8FAFC", "#FFFFFF", "#F1F5F9"],
  dark: ["#0B1120", "#111B2E", "#1A2740"],
};

test("the name of a label can be read in any color and in both themes", () => {
  const levels = ["00", "33", "66", "99", "CC", "FF"];
  const colors = levels.flatMap((r) =>
    levels.flatMap((g) => levels.map((b) => `#${r}${g}${b}`)),
  );
  colors.push(...PRESET_COLORS.map(({ value }) => value));
  for (const [theme, surfaces] of Object.entries(SURFACES)) {
    for (const color of colors) {
      const text = labelTextColor(color, theme);
      for (const surface of surfaces) {
        const ratio = contrast(text, mix(surface, color, TINT[theme]));
        assert.ok(ratio >= 4.5, `${color} as ${text} on ${surface}: ${ratio}`);
      }
    }
  }
});

test("a color that can be read already stays as it is", () => {
  assert.equal(labelTextColor("#1E1B4B", "light"), "#1E1B4B");
  assert.notEqual(labelTextColor("#1E1B4B", "dark"), "#1E1B4B");
  assert.equal(labelTextColor("#FDE68A", "dark"), "#FDE68A");
  assert.notEqual(labelTextColor("#FDE68A", "light"), "#FDE68A");
});

test("the color picker offers every color that an account starts with", () => {
  const presets = PRESET_COLORS.map(({ value }) => value);
  for (const color of [DEFAULT_COLOR, ...INITIAL_LABELS.map((label) => label.color)]) {
    assert.ok(presets.includes(color), color);
  }
});
