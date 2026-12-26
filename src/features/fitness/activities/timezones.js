import { useSyncExternalStore } from "react";

let timezones;

function getTimezones() {
  if (timezones) return timezones;
  const { timeZone } = Intl.DateTimeFormat().resolvedOptions();
  return (timezones = {
    // Some browsers cannot tell. The user then has to choose one.
    current: timeZone && timeZone !== "Etc/Unknown" ? timeZone : null,
    all: Intl.supportedValuesOf?.("timeZone") ?? [],
  });
}

/** The browser's timezones, or null while rendering on the server. */
export const useTimezones = () =>
  useSyncExternalStore(
    () => () => {},
    getTimezones,
    () => null,
  );
