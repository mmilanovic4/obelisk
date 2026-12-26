import { elapsedSeconds } from "@/features/fitness/activities/elapsed";

/*
 * Turns local wall-clock input into UTC instants and applies the rules that
 * involve more than one field. Server only: it relies on the Temporal API.
 */

/** Clock times are often noted without seconds, so allow a minute of slack. */
const DURATION_TOLERANCE_SECONDS = 60;

class NonexistentTimeError extends Error {}

/**
 * A repeated time (clocks going back) means its first occurrence. A skipped
 * time (clocks going forward) never happened and is rejected.
 */
function toInstant(date, time, timezone) {
  const local = date.toPlainDateTime(Temporal.PlainTime.from(time));
  const zoned = local.toZonedDateTime(timezone, { disambiguation: "earlier" });
  if (!zoned.toPlainDateTime().equals(local)) throw new NonexistentTimeError();
  return zoned.toInstant();
}

const toDate = (instant) => instant && new Date(instant.epochMilliseconds);

/** Without a timezone, any date that has begun somewhere on Earth is accepted. */
const EARLIEST_TIMEZONE = "Etc/GMT-14"; // UTC+14

/**
 * A recording has no date of its own, and around midnight or during a long
 * activity it can fall on another day than the activity's date. Returns the day
 * on which it lies within the activity or, failing that, closest to it.
 */
function findRecordingDay(
  recording,
  activity,

  timezone,
) {
  const { date, duration } = activity;
  const known = { seconds: duration ?? 0 };
  const start = activity.startedAt ?? activity.endedAt?.subtract(known);
  const end = activity.endedAt ?? activity.startedAt?.add(known);
  if (!start || !end) return date;

  const secondsOutside = (day, time) => {
    if (!time) return 0;
    const instant = day
      .toZonedDateTime({ timeZone: timezone, plainTime: time })
      .toInstant();
    return Math.max(
      0,
      instant.until(start).total("seconds"),
      end.until(instant).total("seconds"),
    );
  };
  const { startTime, endTime } = recording;
  const endsNextDay =
    startTime && endTime && Temporal.PlainTime.compare(endTime, startTime) < 0;
  const distance = (day) =>
    secondsOutside(day, startTime) +
    secondsOutside(endsNextDay ? day.add({ days: 1 }) : day, endTime);

  // The activity's own date comes first, so it wins when nothing is closer.
  return [0, -1, 1]
    .map((days) => date.add({ days }))
    .reduce((best, day) => (distance(day) < distance(best) ? day : best));
}

export function resolveTimes(input, now = Temporal.Now.instant()) {
  const issues = [];
  const addIssue = (path, message) => issues.push({ path, message });

  const date = Temporal.PlainDate.from(input.date);
  const { timezone } = input;

  const today = now.toZonedDateTimeISO(timezone ?? EARLIEST_TIMEZONE).toPlainDate();
  if (Temporal.PlainDate.compare(date, today) > 0) {
    addIssue("date", "The date is in the future.");
  }

  const parse = (day, time, path) => {
    try {
      return toInstant(day, time, timezone);
    } catch (error) {
      if (!(error instanceof NonexistentTimeError)) throw error;
      addIssue(
        path,
        `${time} did not exist on ${day} in ${timezone} because the clocks changed.`,
      );
      return null;
    }
  };

  /** An end at an earlier clock time than the start is on the next day. */
  const parseRange = (range, day, prefix) => {
    const { startTime, endTime, duration } = range;
    const startedAt = startTime ? parse(day, startTime, `${prefix}startTime`) : null;
    let endedAt = null;
    if (endTime) {
      const order = startTime ? Temporal.PlainTime.compare(endTime, startTime) : 1;
      if (order === 0) {
        addIssue(`${prefix}endTime`, "The end time must differ from the start time.");
      } else {
        endedAt = parse(
          order < 0 ? day.add({ days: 1 }) : day,
          endTime,
          `${prefix}endTime`,
        );
      }
    }
    if (startedAt && endedAt && duration) {
      const elapsed = startedAt.until(endedAt).total("seconds");
      if (duration > elapsed + DURATION_TOLERANCE_SECONDS) {
        addIssue(
          `${prefix}duration`,
          "The duration is longer than the time between start and end.",
        );
      }
    }
    return { startedAt, endedAt };
  };

  const hasTimes = [input, ...input.recordings].some(
    ({ startTime, endTime }) => startTime || endTime,
  );
  if (hasTimes && !timezone) {
    addIssue("timezone", "A timezone is required when a start or end time is given.");
  }

  const none = { startedAt: null, endedAt: null };
  const activity = timezone ? parseRange(input, date, "") : none;

  const recordings = input.recordings.map((recording, index) => {
    const prefix = `recordings.${index}.`;
    if (!timezone) return none;

    const day = findRecordingDay(
      recording,
      { ...activity, date, duration: input.duration },
      timezone,
    );
    return parseRange(recording, day, prefix);
  });

  const toDates = (range) => ({
    startedAt: toDate(range.startedAt),
    endedAt: toDate(range.endedAt),
  });

  const { startedAt, endedAt } = toDates(activity);
  return {
    issues,
    startedAt,
    endedAt,
    /** An explicit duration wins, because it can leave out breaks. */
    duration: input.duration ?? elapsedSeconds(startedAt, endedAt),
    recordings: recordings.map(toDates),
  };
}

/** Rejects data that the sport does not support, instead of dropping it. */
export function checkSportFields(input, sport) {
  const issues = [];
  if (input.distance !== null && !sport.usesDistance) {
    issues.push({ path: "distance", message: `${sport.name} does not use a distance.` });
  }
  if (input.exercises.length && !sport.usesExercises) {
    issues.push({ path: "exercises", message: `${sport.name} does not use exercises.` });
  }
  return issues;
}

/** The inverse of the conversion above, for display and editing. */
export function toLocalTime(instant, timezone) {
  if (!instant || !timezone) return null;
  const time = Temporal.Instant.fromEpochMilliseconds(instant.getTime())
    .toZonedDateTimeISO(timezone)
    .toPlainTime();
  return time.toString({ smallestUnit: time.second ? "second" : "minute" });
}

/**
 * The local date of a recording when it differs from the activity's date, which
 * must be visible because the day is derived and not entered.
 */
export function toOtherDate(recording, timezone, activityDate) {
  const instant = recording.startedAt ?? recording.endedAt;
  if (!instant || !timezone) return null;
  const date = Temporal.Instant.fromEpochMilliseconds(instant.getTime())
    .toZonedDateTimeISO(timezone)
    .toPlainDate()
    .toString();
  return date === activityDate ? null : date;
}
