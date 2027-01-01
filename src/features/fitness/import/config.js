/** Keeps the resolutions, like the JSON itself, within what one request can hold. */
export const MAX_IMPORT_REFERENCES = 1000;

/*
 * The preview returns a reference for every slug in the JSON: `{ type, slug, id }`,
 * where `id` is the entry that has the slug, or null if none does. Confirming sends
 * a resolution for each one: `{ type, slug }` with
 *
 * - `action: "keep", id` for the entry that already had the slug in the preview,
 * - `action: "map", id` or `action: "create", name` for a slug that no entry had.
 */
