/*
 * Confirming an import sends the JSON again, escaped, together with the choices made in
 * the preview. With this limit that stays below `bodySizeLimit` in next.config.mjs, so an
 * import that passes validation can also be confirmed.
 */
export const MAX_IMPORT_BYTES = 500_000;

/** Bytes, because letters outside the Latin alphabet take two or three each. */
export const isImportTooLarge = (text) =>
  new TextEncoder().encode(text).length > MAX_IMPORT_BYTES;

export const IMPORT_TOO_LARGE =
  "The JSON is larger than 500 KB. Split it into smaller imports.";
