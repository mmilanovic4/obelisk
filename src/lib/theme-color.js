/** The page background of each theme in globals.css. */
const LIGHT = "#f8fafc";
const DARK = "#0b1120";

/** The theme-color for a theme preference: browsers and iOS color their bars with it. */
export function getThemeColor(theme) {
  if (theme === "LIGHT") return LIGHT;
  if (theme === "DARK") return DARK;
  return [
    { media: "(prefers-color-scheme: light)", color: LIGHT },
    { media: "(prefers-color-scheme: dark)", color: DARK },
  ];
}
