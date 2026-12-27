import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_COLOR } from "@/features/fitness/colors";
import { badgeColor } from "@/features/fitness/sport-color";
import { INITIAL_SPORTS } from "@/features/fitness/sports";
import { contrast } from "@/lib/color";

// --background, --card and --muted in globals.css.
const SURFACES = {
  light: ["#F8FAFC", "#FFFFFF", "#F1F5F9"],
  dark: ["#0B1120", "#111B2E", "#1A2740"],
};
const ICON = "#FFFFFF";

test("every badge stands out in both themes, and its icon from the badge", () => {
  const levels = ["00", "33", "66", "99", "CC", "FF"];
  const colors = levels.flatMap((r) =>
    levels.flatMap((g) => levels.map((b) => `#${r}${g}${b}`)),
  );
  colors.push(DEFAULT_COLOR, ...INITIAL_SPORTS.map(({ color }) => color));
  for (const [theme, surfaces] of Object.entries(SURFACES)) {
    for (const color of colors) {
      const fill = badgeColor(color, theme);
      for (const other of [ICON, ...surfaces]) {
        const ratio = contrast(fill, other);
        assert.ok(ratio >= 3, `${color} as ${fill} next to ${other}: ${ratio}`);
      }
    }
  }
});

test("a color changes only where it needs to", () => {
  assert.equal(contrast("#000000", "#FFFFFF"), 21);
  for (const color of ["#EF4444", "#3B82F6", DEFAULT_COLOR]) {
    assert.equal(badgeColor(color, "light"), color);
    assert.equal(badgeColor(color, "dark"), color);
  }
  // Too light for a white icon, whatever the theme.
  assert.notEqual(badgeColor("#22C55E", "light"), "#22C55E");
  assert.equal(badgeColor("#22C55E", "dark"), badgeColor("#22C55E", "light"));
  // Too dark for the dark theme only.
  assert.equal(badgeColor("#1E1B4B", "light"), "#1E1B4B");
  assert.notEqual(badgeColor("#1E1B4B", "dark"), "#1E1B4B");
});
