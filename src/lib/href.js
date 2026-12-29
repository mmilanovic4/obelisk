/** Where the app opens: after signing in, from the splash screen and from the logo. */
export const HOME_PATH = "/fitness/overview";

/** Adds the parameters that have a value to the address. */
export function withParams(path, params) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) search.set(key, String(value));
  }
  return search.size ? `${path}?${search}` : path;
}
