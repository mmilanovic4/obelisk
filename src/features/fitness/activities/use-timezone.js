"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

import { TIMEZONE_COOKIE } from "@/features/fitness/activities/config";

/** Tells the server which day it is here. Returns the timezone. */
export function sendTimezone() {
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  document.cookie = `${TIMEZONE_COOKIE}=${encodeURIComponent(timeZone)}; path=/; max-age=31536000; samesite=lax`;
  return timeZone;
}

/**
 * Loads the page again if it depends on today and used another timezone. The cookie is
 * missing when a link is opened first, and outdated after a journey.
 */
export function useTimezone(timezone, dependsOnToday) {
  const router = useRouter();
  useEffect(() => {
    if (dependsOnToday && sendTimezone() !== timezone) router.refresh();
  }, [dependsOnToday, timezone, router]);
}
