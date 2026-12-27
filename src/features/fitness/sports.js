/** For sports without a color of their own. Also the default in the database. */
export const DEFAULT_SPORT_COLOR = "#64748B";

/** What the color picker offers first. Any other color can be chosen as well. */
export const SPORT_COLORS = [
  { name: "Red", value: "#EF4444" },
  { name: "Orange", value: "#F97316" },
  { name: "Amber", value: "#F59E0B" },
  { name: "Lime", value: "#84CC16" },
  { name: "Green", value: "#22C55E" },
  { name: "Teal", value: "#14B8A6" },
  { name: "Cyan", value: "#06B6D4" },
  { name: "Blue", value: "#3B82F6" },
  { name: "Indigo", value: "#6366F1" },
  { name: "Violet", value: "#8B5CF6" },
  { name: "Pink", value: "#EC4899" },
  { name: "Slate", value: DEFAULT_SPORT_COLOR },
];

/**
 * The sports a new account starts with. From then on they are ordinary catalog
 * entries, and what each one records is stored with it.
 */
export const INITIAL_SPORTS = [
  {
    name: "Strength Training",
    slug: "strength-training",
    usesDistance: false,
    usesExercises: true,
    color: "#EF4444",
  },
  {
    name: "Treadmill",
    slug: "treadmill",
    usesDistance: true,
    usesExercises: false,
    color: "#22C55E",
  },
  {
    name: "Stretching",
    slug: "stretching",
    usesDistance: false,
    usesExercises: false,
    color: "#3B82F6",
  },
];
