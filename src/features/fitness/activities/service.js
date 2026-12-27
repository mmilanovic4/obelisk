import "server-only";

import { randomUUID } from "node:crypto";

import { checkSportFields, resolveTimes } from "@/features/fitness/activities/resolve";

import { claimSubmission } from "@/features/fitness/activities/submission";

import { db, TRANSACTION_OPTIONS } from "@/lib/db";
import { UserError } from "@/lib/errors";

const unique = (ids) => [...new Set(ids.filter((id) => id !== null))];

/** Loads every referenced catalog entry, limited to those the user owns. */
async function loadReferences(tx, idUser, inputs) {
  const query = (ids) => ({
    where: { idUser, id: { in: unique(ids) } },
    select: { id: true },
  });
  const idSports = unique(inputs.map((i) => i.idSport));
  // The lock keeps what a sport records from changing until the activities are
  // saved. The ids are sorted so that two transactions cannot deadlock.
  await tx.$queryRaw`
    SELECT "id" FROM "public"."Sport"
    WHERE "idUser" = ${idUser}::uuid AND "id" = ANY(${idSports}::uuid[])
    ORDER BY "id" FOR SHARE`;
  const sports = await tx.sport.findMany({ where: { idUser, id: { in: idSports } } });
  const locations = await tx.location.findMany(query(inputs.map((i) => i.idLocation)));
  const exercises = await tx.exercise.findMany(
    query(inputs.flatMap((i) => i.exercises.map((e) => e.idExercise))),
  );
  const devices = await tx.device.findMany(
    query(inputs.flatMap((i) => i.recordings.map((r) => r.idDevice))),
  );
  const labels = await tx.label.findMany(query(inputs.flatMap((i) => i.idLabels)));
  const toIds = (rows) => new Set(rows.map((row) => row.id));
  return {
    sports: new Map(sports.map((sport) => [sport.id, sport])),
    locations: toIds(locations),
    exercises: toIds(exercises),
    devices: toIds(devices),
    labels: toIds(labels),
  };
}

/** Validates everything that zod cannot and builds the activity's rows. */
async function prepare(tx, idUser, items) {
  const owned = await loadReferences(
    tx,
    idUser,
    items.map((item) => item.input),
  );
  const issues = [];

  const rows = items.map(({ id, input, path }) => {
    const { idSport, idLocation, exercises, recordings } = input;
    // An import can use one label for several slugs.
    const idLabels = unique(input.idLabels);
    const { issues: timeIssues, ...times } = resolveTimes(input);
    const found = [...timeIssues];

    const sport = owned.sports.get(idSport);
    if (sport) found.push(...checkSportFields(input, sport));
    else found.push({ path: "idSport", message: "Choose a sport." });
    if (idLocation && !owned.locations.has(idLocation)) {
      found.push({ path: "idLocation", message: "Choose a location." });
    }
    if (idLabels.some((idLabel) => !owned.labels.has(idLabel))) {
      found.push({
        path: "idLabels",
        message: "A chosen label no longer exists. Remove it.",
      });
    }
    exercises.forEach(({ idExercise }, index) => {
      if (!owned.exercises.has(idExercise)) {
        found.push({
          path: `exercises.${index}.idExercise`,
          message: "Choose an exercise.",
        });
      }
    });
    recordings.forEach(({ idDevice }, index) => {
      if (!owned.devices.has(idDevice)) {
        found.push({
          path: `recordings.${index}.idDevice`,
          message: "Choose a device.",
        });
      }
    });
    issues.push(...found.map((issue) => ({ ...issue, path: `${path}${issue.path}` })));

    const exerciseRows = exercises.map((exercise, position) => ({
      id: randomUUID(),
      idUser,
      idActivity: id,
      idExercise: exercise.idExercise,
      position,
      notes: exercise.notes,
    }));

    return {
      activity: {
        idSport,
        idLocation,
        name: input.name,
        date: new Date(input.date),
        startedAt: times.startedAt,
        endedAt: times.endedAt,
        timezone: input.timezone,
        duration: times.duration,
        distance: input.distance,
        notes: input.notes,
      },
      exercises: exerciseRows,
      sets: exercises.flatMap((exercise, index) =>
        exercise.sets.map((set, position) => ({
          idActivityExercise: exerciseRows[index].id,
          position,
          reps: set.reps,
          weight: set.weight,
        })),
      ),
      recordings: recordings.map((recording, index) => ({
        idUser,
        idActivity: id,
        idDevice: recording.idDevice,
        startedAt: times.recordings[index].startedAt,
        endedAt: times.recordings[index].endedAt,
        duration: recording.duration,
        calories: recording.calories,
        averageHeartRate: recording.averageHeartRate,
      })),
      labels: idLabels.map((idLabel) => ({ idActivity: id, idLabel, idUser })),
    };
  });

  if (issues.length) throw new UserError("Check the highlighted fields.", issues);
  return rows;
}

async function insertDetails(tx, rows) {
  await tx.activityExercise.createMany({ data: rows.flatMap((row) => row.exercises) });
  await tx.activityExerciseSet.createMany({ data: rows.flatMap((row) => row.sets) });
  await tx.activityRecording.createMany({ data: rows.flatMap((row) => row.recordings) });
  await tx.activityLabel.createMany({ data: rows.flatMap((row) => row.labels) });
}

export async function createActivities(tx, idUser, items) {
  const rows = await prepare(tx, idUser, items);
  await tx.activity.createMany({
    data: rows.map((row, index) => ({ ...row.activity, id: items[index].id, idUser })),
  });
  await insertDetails(tx, rows);
}

/**
 * Saves the "new activity" form. `id` is generated by the browser when the form
 * opens and identifies both the submission and the activity, so submitting the
 * same form again is harmless.
 */
export async function saveNewActivity(idUser, id, input) {
  await db.$transaction(async (tx) => {
    if (await claimSubmission(tx, idUser, id, input)) {
      await createActivities(tx, idUser, [{ id, input, path: "" }]);
    } else if (!(await tx.activity.count({ where: { id, idUser } }))) {
      throw new UserError(
        "This activity was already saved and has been deleted since. Open a new form to add it again.",
      );
    }
  }, TRANSACTION_OPTIONS);
}

/**
 * Replaces the activity, but only the version that the user was editing. An edit
 * made meanwhile, in another tab or on another device, is never overwritten.
 */
export async function updateActivity(idUser, id, revision, input) {
  await db.$transaction(async (tx) => {
    const [row] = await prepare(tx, idUser, [{ id, input, path: "" }]);
    // Updating first locks the row, so of two concurrent edits the second one
    // finds the new revision and stops before it replaces anything.
    const { count } = await tx.activity.updateMany({
      where: { id, idUser, revision },
      data: { ...row.activity, revision: { increment: 1 } },
    });
    if (!count) {
      const exists = await tx.activity.count({ where: { id, idUser } });
      throw new UserError(
        exists
          ? "This activity has changed since you opened it, in another tab or by an earlier save whose answer was lost. Your version was not saved, and nothing was overwritten."
          : "This activity no longer exists.",
      );
    }
    await tx.activityExercise.deleteMany({ where: { idActivity: id } });
    await tx.activityRecording.deleteMany({ where: { idActivity: id } });
    await tx.activityLabel.deleteMany({ where: { idActivity: id } });
    await insertDetails(tx, [row]);
  }, TRANSACTION_OPTIONS);
}

/** Deletes the activity, but only the version that the user was looking at. */
export async function removeActivity(idUser, id, revision) {
  const { count } = await db.activity.deleteMany({ where: { id, idUser, revision } });
  if (count) return;
  const exists = await db.activity.count({ where: { id, idUser } });
  throw new UserError(
    exists
      ? "This activity has changed since this page was opened, so it was not deleted. Reload the page and review it first."
      : "This activity no longer exists.",
  );
}
