/** The address of the Activities page. Without a `page` it opens the first one. */
export function activitiesHref(filters) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value) params.set(key, String(value));
  }
  return params.size ? `/fitness/activities?${params}` : "/fitness/activities";
}
