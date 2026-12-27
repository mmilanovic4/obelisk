/** Longer searches are cut off, both in the search field and in the URL. */
export const MAX_SEARCH_LENGTH = 200;

/** Filters that depend on the current date. Any other range uses two dates. */
export const PERIODS = {
  week: "This week",
  month: "This month",
  year: "This year",
};

/** Written by the browser, because only it knows which day it is for the user. */
export const TIMEZONE_COOKIE = "timezone";
