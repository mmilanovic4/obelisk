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
  },
  { name: "Treadmill", slug: "treadmill", usesDistance: true, usesExercises: false },
  { name: "Stretching", slug: "stretching", usesDistance: false, usesExercises: false },
];
