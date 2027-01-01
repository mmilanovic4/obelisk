import "server-only";

import { cookies } from "next/headers";

import { getLatestDate as resolveLatestDate, readTimezone } from "@/lib/period";
import { TIMEZONE_COOKIE } from "@/lib/period-config";

const readCookie = async () => (await cookies()).get(TIMEZONE_COOKIE)?.value;

/** The user's timezone. Pages that depend on it also need the `useTimezone` hook. */
export const getTimezone = async () => readTimezone(await readCookie());

/** The latest date that is not in the future for the user. */
export const getLatestDate = async () => resolveLatestDate(await readCookie());
