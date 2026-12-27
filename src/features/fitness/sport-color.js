import { contrast, mix } from "@/lib/color";

/**
 * The color of a hovered table row (--muted in globals.css). Of all the surfaces a
 * badge is drawn on, it leaves the least contrast in either theme.
 */
export const SURFACES = { light: "#F1F5F9", dark: "#1A2740" };

/** What WCAG 2.2 requires of graphics (success criterion 1.4.11). */
const MIN_CONTRAST = 3;

/**
 * Returns the color itself, or the closest shade towards `target`, which is black or
 * white, that stands out from the surface.
 */
export function shadeFor(surface, color, target, minContrast) {
  for (let percent = 0; percent < 100; percent += 1) {
    const candidate = mix(color, target, percent / 100);
    if (contrast(candidate, surface) >= minContrast) return candidate;
  }
  return target;
}

/** The fill of a badge that is visible in the theme and holds a white icon. */
export function badgeColor(color, theme) {
  // White is lighter than the light surface, so this is enough for the icon as well.
  const fill = shadeFor(SURFACES.light, color, "#000000", MIN_CONTRAST);
  return theme === "light"
    ? fill
    : shadeFor(SURFACES.dark, fill, "#FFFFFF", MIN_CONTRAST);
}
