/** Adds the parameters that have a value to the address. */
export function withParams(path, params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, String(value));
  }
  return search.size ? `${path}?${search}` : path;
}
