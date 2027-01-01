/** Longer searches are cut off, both in the search field and in the URL. */
export const MAX_SEARCH_LENGTH = 200;

/** Cuts off a long search, but never in the middle of a character such as an emoji. */
export function truncateSearch(text) {
  const isSplit = text.codePointAt(MAX_SEARCH_LENGTH - 1) > 0xffff;
  return text.slice(0, MAX_SEARCH_LENGTH - (isSplit ? 1 : 0));
}

/** Prisma passes these on to LIKE, where they would match any text. */
export const escapeLike = (text) => text.replace(/[\\%_]/g, "\\$&");
