/** For sports without a color of their own. Also the default in the database. */
export const DEFAULT_SPORT_COLOR = "#64748B";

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
