import { z } from "zod";

import { roundCanonical } from "@/lib/units";
import { slugSchema, storableText } from "@/lib/validation";

/*
 * The manual form and the JSON import share these rules. They differ only in
 * how they reference catalog entries: the form uses ids, the import uses slugs.
 * Measurements are always canonical: kg, m, s, bpm, kcal.
 */

const optional = (schema) => schema.nullable().default(null);

const text = (max) =>
  optional(
    storableText()
      .trim()
      .max(max)
      .transform((value) => value || null),
  );

const list = (item, max) =>
  z
    .array(item)
    .max(max)
    .nullable()
    .default([])
    .transform((items) => items ?? []);

const integer = (min, max) => z.number().int("Must be a whole number.").min(min).max(max);

const WEEK = 7 * 24 * 60 * 60;
const duration = optional(integer(1, WEEK));

const time = optional(
  z
    .string()
    .regex(
      /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/,
      "Use a 24-hour local time such as 18:30.",
    ),
);

/**
 * Asks Temporal, which later resolves the times, because Intl also accepts
 * abbreviations such as CST. Temporal in turn accepts whole timestamps, but then
 * the name of the timezone is a different one.
 */
function isTimezone(value) {
  if (!/^[A-Za-z]/.test(value)) return false; // Offsets are not timezones.
  try {
    const { timeZoneId } = Temporal.Now.zonedDateTimeISO(value);
    return timeZoneId.toLowerCase() === value.toLowerCase();
  } catch {
    return false;
  }
}

const setSchema = z.strictObject({
  weight: optional(
    z
      .number()
      .min(0)
      .max(2000)
      .refine(
        (value) => value === 0 || roundCanonical("weight", value) > 0,
        "Use 0 or at least 0.0001 kg.",
      )
      .transform((value) => roundCanonical("weight", value)),
  ),
  reps: integer(1, 10_000),
});

const recordingFields = {
  startTime: time,
  endTime: time,
  duration,
  calories: optional(integer(0, 100_000)),
  averageHeartRate: optional(integer(20, 260)),
};

const exerciseFields = {
  notes: text(2000),
  sets: list(setSchema, 100),
};

const activityFields = {
  name: text(120),
  date: z.iso
    .date("Use a real date formatted as YYYY-MM-DD.")
    .refine((value) => value >= "1900-01-01", "The date is too far in the past."),
  startTime: time,
  endTime: time,
  timezone: optional(
    z.string().refine(isTimezone, "Use an IANA timezone such as Europe/Belgrade."),
  ),
  duration,
  distance: optional(
    z
      .number()
      .min(0.01)
      .max(10_000_000)
      .transform((value) => roundCanonical("distance", value)),
  ),
  notes: text(10_000),
};

const MAX_LABELS = 20;

export const activityInputSchema = z.strictObject({
  ...activityFields,
  idSport: z.uuid("Choose a sport."),
  idLocation: optional(z.uuid()),
  idLabels: list(z.uuid(), MAX_LABELS),
  exercises: list(
    z.strictObject({ ...exerciseFields, idExercise: z.uuid("Choose an exercise.") }),
    100,
  ),
  recordings: list(
    z.strictObject({ ...recordingFields, idDevice: z.uuid("Choose a device.") }),
    20,
  ),
});

export const MAX_IMPORT_ACTIVITIES = 100;

export const importSchema = z.strictObject({
  activities: z
    .array(
      z.strictObject({
        ...activityFields,
        sport: slugSchema,
        location: optional(slugSchema),
        labels: list(slugSchema, MAX_LABELS),
        exercises: list(z.strictObject({ ...exerciseFields, exercise: slugSchema }), 100),
        recordings: list(z.strictObject({ ...recordingFields, device: slugSchema }), 20),
      }),
    )
    .min(1, "Add at least one activity.")
    .max(MAX_IMPORT_ACTIVITIES),
});
