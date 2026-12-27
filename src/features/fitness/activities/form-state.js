import { formatDate, formatTime, parseDate, parseTime } from "@/lib/datetime";
import { fromInput, toInput } from "@/lib/units";

/*
 * The form keeps what the user typed as text, in the user's formats and units.
 * These functions convert to and from the canonical activity input. The formats
 * and units stay with the text: after a change of preferences elsewhere, the same
 * text would otherwise mean another date or distance.
 */

const newKey = () => crypto.randomUUID();

const EMPTY_DURATION = { hours: "", minutes: "", seconds: "" };

export const newSet = (previous) => ({
  weight: "",
  // Stored value behind `weight`, kept to avoid rounding when untouched.
  originalWeight: null,
  reps: "",
  ...previous,
  key: newKey(),
});

export const newExercise = () => ({
  key: newKey(),
  idExercise: null,
  notes: "",
  sets: [newSet()],
});

export const newRecording = () => ({
  key: newKey(),
  idDevice: null,
  startTime: "",
  endTime: "",
  duration: EMPTY_DURATION,
  calories: "",
  averageHeartRate: "",
});

/*
 * Changes to lists name their item by its key instead of its position. A result
 * that arrives late then reaches the right item, or none if it was removed.
 */

/** `change` holds the new values, or calculates them from the current item. */
export const changeItem = (items, key, change) =>
  items.map((item) =>
    item.key === key
      ? { ...item, ...(typeof change === "function" ? change(item) : change) }
      : item,
  );

export const removeItem = (items, key) => items.filter((item) => item.key !== key);

export function moveItem(items, key, offset) {
  const from = items.findIndex((item) => item.key === key);
  const to = from + offset;
  if (from < 0 || to < 0 || to >= items.length) return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

export function toDurationText(seconds) {
  if (seconds === null) return EMPTY_DURATION;
  return {
    hours: String(Math.floor(seconds / 3600)),
    minutes: String(Math.floor((seconds % 3600) / 60)),
    seconds: String(seconds % 60),
  };
}

export function toFormState(activity, preferences) {
  const { dateFormat, timeFormat, measurementSystem } = preferences;
  const time = (value) => (value ? formatTime(value, timeFormat) : "");
  const number = (value) => value?.toString() ?? "";

  return {
    preferences,
    name: activity?.name ?? "",
    idSport: activity?.sport.id ?? null,
    idLocation: activity?.location?.id ?? null,
    idLabels: (activity?.labels ?? []).map((label) => label.id),
    date: activity ? formatDate(activity.date, dateFormat) : "",
    startTime: time(activity?.startTime ?? null),
    endTime: time(activity?.endTime ?? null),
    // Null until the user picks one: the browser's timezone is suggested.
    timezone: activity?.timezone ?? null,
    // Null while it follows the start and end time.
    duration:
      activity && activity.duration !== activity.elapsed
        ? toDurationText(activity.duration)
        : null,
    distance: toInput("distance", activity?.distance ?? null, measurementSystem),
    notes: activity?.notes ?? "",
    exercises: (activity?.exercises ?? []).map((item) => ({
      key: item.id,
      idExercise: item.exercise.id,
      notes: item.notes ?? "",
      sets: item.sets.map((set) => ({
        key: set.id,
        weight: toInput("weight", set.weight, measurementSystem),
        originalWeight: set.weight,
        reps: String(set.reps),
      })),
    })),
    recordings: (activity?.recordings ?? []).map((item) => ({
      key: item.id,
      idDevice: item.device.id,
      startTime: time(item.startTime),
      endTime: time(item.endTime),
      duration: toDurationText(item.duration),
      calories: number(item.calories),
      averageHeartRate: number(item.averageHeartRate),
    })),
  };
}

/**
 * Converts the form to the server's input. Text that cannot be parsed is
 * reported here; all other rules are checked on the server.
 */
export function toActivityInput(state, context) {
  const { original, browserTimezone } = context;
  const { dateFormat, timeFormat, measurementSystem } = state.preferences;
  const issues = [];

  function parse(path, text, value, message) {
    if (text.trim() && value === null) issues.push({ path, message });
    return value;
  }
  const time = (path, text) =>
    parse(
      path,
      text,
      parseTime(text),
      `Enter a time such as ${formatTime("18:30", timeFormat)}.`,
    );
  const measurement = (path, quantity, text, originalValue) => {
    const value = fromInput(quantity, text, measurementSystem, originalValue);
    return parse(path, text, Number.isNaN(value) ? null : value, "Enter a number.");
  };
  const integer = (path, text) => {
    const trimmed = text.trim();
    const value = /^\d+$/.test(trimmed) ? Number(trimmed) : null;
    return parse(path, trimmed, value, "Enter a whole number.");
  };
  const duration = (path, { hours, minutes, seconds }) => {
    if (![hours, minutes, seconds].some((text) => text.trim())) return null;
    const [h, m, s] = [hours, minutes, seconds].map((text) =>
      /^\d*$/.test(text.trim()) ? Number(text) : NaN,
    );
    const total = h * 3600 + m * 60 + s;
    if (Number.isNaN(total)) {
      issues.push({ path, message: "Enter whole numbers." });
      return null;
    }
    return total;
  };

  const date = parseDate(state.date, dateFormat);
  if (!date) {
    issues.push({
      path: "date",
      message: `Enter a date such as ${formatDate("2026-12-26", dateFormat)}.`,
    });
  }

  const hasTimes = [state, ...state.recordings].some(
    ({ startTime, endTime }) => startTime.trim() || endTime.trim(),
  );

  const input = {
    name: state.name,
    idSport: state.idSport ?? "",
    idLocation: state.idLocation,
    idLabels: state.idLabels,
    date: date ?? "",
    startTime: time("startTime", state.startTime),
    endTime: time("endTime", state.endTime),
    // Without a time, the suggested timezone would be a made-up fact.
    timezone: hasTimes ? (state.timezone ?? browserTimezone) : state.timezone,
    // The server calculates a missing duration from the start and end time.
    duration: state.duration && duration("duration", state.duration),
    distance: measurement(
      "distance",
      "distance",
      state.distance,
      original?.distance ?? null,
    ),
    notes: state.notes,
    exercises: state.exercises.map((exercise, i) => ({
      idExercise: exercise.idExercise ?? "",
      notes: exercise.notes,
      sets: exercise.sets.map((set, j) => {
        const path = `exercises.${i}.sets.${j}`;
        const reps = integer(`${path}.reps`, set.reps);
        if (!set.reps.trim()) {
          issues.push({ path: `${path}.reps`, message: "Enter the repetitions." });
        }
        return {
          weight: measurement(`${path}.weight`, "weight", set.weight, set.originalWeight),
          reps: reps ?? 0,
        };
      }),
    })),
    recordings: state.recordings.map((recording, i) => {
      const path = `recordings.${i}`;
      return {
        idDevice: recording.idDevice ?? "",
        startTime: time(`${path}.startTime`, recording.startTime),
        endTime: time(`${path}.endTime`, recording.endTime),
        duration: duration(`${path}.duration`, recording.duration),
        calories: integer(`${path}.calories`, recording.calories),
        averageHeartRate: integer(`${path}.averageHeartRate`, recording.averageHeartRate),
      };
    }),
  };

  return { input, issues };
}
