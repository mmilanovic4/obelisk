/*
 * Confirming sends the JSON again, escaped, together with a resolution for every
 * reference. With these limits that stays below `bodySizeLimit` in
 * next.config.mjs, so an import that passes validation can also be confirmed.
 */
export const MAX_IMPORT_BYTES = 500_000;
export const MAX_IMPORT_REFERENCES = 1000;

/** Bytes, because letters outside the Latin alphabet take two or three each. */
export const isImportTooLarge = (text) =>
  new TextEncoder().encode(text).length > MAX_IMPORT_BYTES;

export const IMPORT_TOO_LARGE =
  "The JSON is larger than 500 KB. Split it into smaller imports.";

/*
 * The preview returns a reference for every slug in the JSON: `{ type, slug, id }`,
 * where `id` is the entry that has the slug, or null if none does. Confirming sends
 * a resolution for each one: `{ type, slug }` with
 *
 * - `action: "keep", id` for the entry that already had the slug in the preview,
 * - `action: "map", id` or `action: "create", name` for a slug that no entry had.
 */
