/*
 * The time between start and end, which is the default for an activity's
 * duration. The server decides what is saved (see resolve.js). The browser only
 * shows the same value in advance, and not every browser has the Temporal API.
 */

export const elapsedSeconds = (startedAt, endedAt) =>
  startedAt && endedAt
    ? Math.round((endedAt.getTime() - startedAt.getTime()) / 1000)
    : null;

const DAY = 24 * 60 * 60 * 1000;

/** The first instant at which clocks show this time, or null if none does. */
function toInstant(date, time, timeZone) {
  const wall = Date.parse(`${date}T${time}Z`);
  // Swedish dates are written like ISO ones.
  const toWall = (instant) =>
    Date.parse(
      `${new Date(instant).toLocaleString("sv-SE", { timeZone }).replace(" ", "T")}Z`,
    );
  // The clocks may change on this day, so try the offsets before and after it.
  const instants = [wall - DAY, wall + DAY]
    .map((nearby) => wall - (toWall(nearby) - nearby))
    .filter((instant) => toWall(instant) === wall);
  return instants.length ? new Date(Math.min(...instants)) : null;
}

/**
 * Without a date, this is the plain difference between the two clock times. Null
 * also when this browser does not know the timezone; the server still does.
 */
export function calculateElapsed({ date, startTime, endTime, timezone }) {
  if (!startTime || !endTime || !timezone) return null;
  const day = date ?? "2000-01-01";
  const zone = date ? timezone : "UTC";
  const withSeconds = (time) => (time.length === 5 ? `${time}:00` : time);
  const [start, end] = [withSeconds(startTime), withSeconds(endTime)];
  if (start === end) return null;
  const endDay =
    end < start ? new Date(Date.parse(day) + DAY).toISOString().slice(0, 10) : day;
  try {
    return elapsedSeconds(toInstant(day, start, zone), toInstant(endDay, end, zone));
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}
