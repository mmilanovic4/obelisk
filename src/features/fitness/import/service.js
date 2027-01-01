import "server-only";

import { randomUUID } from "node:crypto";

import { elapsedSeconds } from "@/features/fitness/activities/elapsed";
import {
  checkSportFields,
  resolveTimes,
  toLocalTime,
  toOtherDate,
} from "@/features/fitness/activities/resolve";

import { createActivities } from "@/features/fitness/activities/service";
import { claimSubmission } from "@/lib/submission";
import { CATALOG_TYPES } from "@/features/fitness/catalog/config";
import { getCatalogOptions } from "@/features/fitness/catalog/queries";
import { getDelegate } from "@/features/fitness/catalog/service";

import {
  collectReferences,
  describePath,
  parseImport,
} from "@/features/fitness/import/parse";

import { db, TRANSACTION_OPTIONS } from "@/lib/db";
import { isReferenceViolation, isUniqueViolation, UserError } from "@/lib/errors";

function parseOrThrow(text) {
  const result = parseImport(text);
  if (!result.ok) throw new UserError("The JSON has problems.", result.issues);
  return result.activities;
}

/** Turns issue paths such as "activities.0.distance" into readable ones. */
function describeIssues(issues, text) {
  const json = JSON.parse(text);
  return issues.map((issue) => ({ ...issue, path: describePath(issue.path, json) }));
}

async function findSaved(idUser, activities) {
  const dates = [...new Set(activities.map((activity) => activity.date))];
  const rows = await db.activity.findMany({
    where: { idUser, date: { in: dates.map((date) => new Date(date)) } },
    select: {
      date: true,
      idSport: true,
      name: true,
      startedAt: true,
      endedAt: true,
      timezone: true,
      duration: true,
      distance: true,
      exercises: { orderBy: { position: "asc" }, select: { idExercise: true } },
    },
  });
  return rows.map((row) => ({
    date: row.date.toISOString().slice(0, 10),
    sport: row.idSport,
    exercises: row.exercises.map((item) => item.idExercise),
    name: row.name,
    startTime: toLocalTime(row.startedAt, row.timezone),
    // A calculated duration says nothing that the times do not.
    duration:
      row.duration === elapsedSeconds(row.startedAt, row.endedAt) ? null : row.duration,
    distance: row.distance?.toNumber() ?? null,
  }));
}

/** Validates and describes an import. It never writes anything. */
export async function describeImport(idUser, text) {
  const activities = parseOrThrow(text);
  const slugs = collectReferences(activities);
  const types = CATALOG_TYPES.filter((type) => slugs[type].length);
  const [options, saved] = await Promise.all([
    getCatalogOptions(idUser, types),
    findSaved(idUser, activities),
  ]);

  const sports = new Map(options.sports.map((sport) => [sport.slug, sport]));
  const issues = activities.flatMap((activity, index) => {
    const sport = sports.get(activity.sport);
    return sport
      ? checkSportFields(activity, sport).map((issue) => ({
          ...issue,
          path: `activities.${index}.${issue.path}`,
        }))
      : [];
  });
  if (issues.length) {
    throw new UserError("The JSON has problems.", describeIssues(issues, text));
  }

  return {
    idImport: randomUUID(),
    options,
    saved,
    references: types.flatMap((type) => {
      const ids = new Map(options[type].map((option) => [option.slug, option.id]));
      return slugs[type].map((slug) => ({ type, slug, id: ids.get(slug) ?? null }));
    }),
    activities: activities.map((activity) => {
      const { duration, recordings } = resolveTimes(activity);
      return {
        ...activity,
        /** What will be saved: the given duration or the calculated one. */
        savedDuration: duration,
        recordings: activity.recordings.map((recording, index) => ({
          ...recording,
          /** Set only when it is not the activity's date. */
          otherDate: toOtherDate(recordings[index], activity.timezone, activity.date),
        })),
      };
    }),
  };
}

const catalogChanged = () =>
  new UserError(
    "The catalog has changed since the preview. Nothing was saved. Validate the JSON again.",
  );

/**
 * Returns the entry id for every slug, creating what the user chose to create.
 * It refuses to continue when a slug no longer means what the preview showed.
 */
async function resolveReferences(tx, idUser, type, slugs, resolutions) {
  if (!slugs.length) return () => undefined;
  const existing = await getDelegate(tx, type).findMany({
    where: { idUser, slug: { in: slugs } },
    select: { id: true, slug: true },
  });
  const existingIds = new Map(existing.map((entry) => [entry.slug, entry.id]));
  const chosen = new Map(
    resolutions.filter((item) => item.type === type).map((item) => [item.slug, item]),
  );

  const ids = new Map();
  const created = [];
  for (const slug of slugs) {
    const resolution = chosen.get(slug);
    const expectedId = resolution?.action === "keep" ? resolution.id : undefined;
    if (!resolution || existingIds.get(slug) !== expectedId) throw catalogChanged();
    if (resolution.action === "create") {
      const id = randomUUID();
      created.push({ id, idUser, slug, name: resolution.name });
      ids.set(slug, id);
    } else {
      ids.set(slug, resolution.id); // Ownership is checked on insert.
    }
  }
  if (created.length) await getDelegate(tx, type).createMany({ data: created });
  return (slug) => ids.get(slug);
}

/**
 * Imports the confirmed text, together with new catalog entries, or nothing at
 * all. `alreadyImported` means that an earlier request with the same id did it.
 */
export async function saveImport(idUser, { idImport, text, resolutions }) {
  const activities = parseOrThrow(text);
  const slugs = collectReferences(activities);
  const keys = new Set(resolutions.map(({ type, slug }) => `${type}:${slug}`));
  if (keys.size !== resolutions.length) {
    throw new UserError("The import has two choices for the same entry.");
  }

  try {
    const isNew = await db.$transaction(async (tx) => {
      const content = { text, resolutions };
      if (!(await claimSubmission(tx, idUser, idImport, content, "activities"))) {
        return false;
      }
      const resolve = (type) =>
        resolveReferences(tx, idUser, type, slugs[type], resolutions);
      const sportId = await resolve("sports");
      const exerciseId = await resolve("exercises");
      const locationId = await resolve("locations");
      const deviceId = await resolve("devices");
      const labelId = await resolve("labels");

      await createActivities(
        tx,
        idUser,
        activities.map(({ sport, location, labels, ...activity }, index) => ({
          id: randomUUID(),
          path: `activities.${index}.`,
          input: {
            ...activity,
            idSport: sportId(sport),
            idLocation: location && locationId(location),
            idLabels: labels.map(labelId),
            exercises: activity.exercises.map(({ exercise, ...rest }) => ({
              ...rest,
              idExercise: exerciseId(exercise),
            })),
            recordings: activity.recordings.map(({ device, ...rest }) => ({
              ...rest,
              idDevice: deviceId(device),
            })),
          },
        })),
      );
      return true;
    }, TRANSACTION_OPTIONS);
    return { count: activities.length, alreadyImported: !isNew };
  } catch (error) {
    if (error instanceof UserError && error.issues.length) {
      throw new UserError("The import has problems.", describeIssues(error.issues, text));
    }
    // An entry was created or deleted while this transaction was running.
    if (isUniqueViolation(error) || isReferenceViolation(error)) throw catalogChanged();
    throw error;
  }
}
