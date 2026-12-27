/**
 * The color of a hovered table row (--muted in globals.css). Of all the surfaces a
 * badge is drawn on, it leaves the least contrast in either theme.
 */
const SURFACES = { light: "#F1F5F9", dark: "#1A2740" };

/** What WCAG 2.2 requires of graphics (success criterion 1.4.11). */
const MIN_CONTRAST = 3;

const toChannels = (hex) =>
  [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));

function luminance(hex) {
  const [red, green, blue] = toChannels(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function contrast(a, b) {
  const [darker, lighter] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Moves a color towards black or white, by a share between 0 and 1. */
function shade(hex, target, share) {
  const channels = toChannels(hex).map((channel) =>
    Math.round(channel + (target - channel) * share)
      .toString(16)
      .padStart(2, "0"),
  );
  return `#${channels.join("")}`.toUpperCase();
}

/** Returns the color itself, or the closest shade that stands out from the surface. */
function shadeFor(surface, color, target) {
  for (let percent = 0; percent < 100; percent += 1) {
    const candidate = shade(color, target, percent / 100);
    if (contrast(candidate, surface) >= MIN_CONTRAST) return candidate;
  }
  return shade(color, target, 1);
}

/** The fill of a badge that is visible in the theme and holds a white icon. */
export function badgeColor(color, theme) {
  // White is lighter than the light surface, so this is enough for the icon as well.
  const fill = shadeFor(SURFACES.light, color, 0);
  return theme === "light" ? fill : shadeFor(SURFACES.dark, fill, 255);
}
