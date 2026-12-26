const withSeconds = (time) => (time?.length === 5 ? `${time}:00` : time);

/**
 * Two activities may be the same when they share the date and sport and nothing
 * known about both of them differs. This only drives a warning.
 */
export function mayBeDuplicate(a, b) {
  if (a.date !== b.date || a.sport !== b.sport) return false;
  const agree = (x, y) => x === null || y === null || x === y;
  return (
    agree(a.name?.toLowerCase() ?? null, b.name?.toLowerCase() ?? null) &&
    agree(withSeconds(a.startTime), withSeconds(b.startTime)) &&
    agree(a.duration, b.duration) &&
    agree(a.distance, b.distance) &&
    agree(a.exercises.join() || null, b.exercises.join() || null)
  );
}

/**
 * Finds the likely duplicates among saved activities and earlier ones in the
 * same import. `identify` returns the catalog entry a slug stands for, so the
 * result depends on the user's current choices.
 */
export function findDuplicates(activities, saved, identify) {
  const fingerprints = activities.map((activity) => ({
    ...activity,
    sport: identify("sports", activity.sport),
    exercises: activity.exercises.map((item) => identify("exercises", item.exercise)),
  }));
  return fingerprints.map((item, index) => {
    if (saved.some((other) => mayBeDuplicate(item, other))) return "saved";
    const earlier = fingerprints.slice(0, index);
    return earlier.some((other) => mayBeDuplicate(item, other)) ? "import" : null;
  });
}
