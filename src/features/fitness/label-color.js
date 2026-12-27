import { shadeFor, SURFACES } from "@/features/fitness/sport-color";
import { mix } from "@/lib/color";

/** How much of the label's color its badge shows, as in label-badge.jsx. */
export const TINT = { light: 0.15, dark: 0.2 };

/** What WCAG 2.2 requires of small text (success criterion 1.4.3). */
const MIN_CONTRAST = 4.5;

/** The color itself, or the closest shade that can be read on a tint of the color. */
export function labelTextColor(color, theme) {
  const tint = mix(SURFACES[theme], color, TINT[theme]);
  return shadeFor(tint, color, theme === "light" ? "#000000" : "#FFFFFF", MIN_CONTRAST);
}
