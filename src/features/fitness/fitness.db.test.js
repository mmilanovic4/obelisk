import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, test } from "node:test";

import { DEFAULT_COLOR } from "@/features/fitness/colors";
import { findDuplicates } from "@/features/fitness/import/duplicates";
import { INITIAL_LABELS } from "@/features/fitness/labels";
import { createTestDatabase } from "@/lib/test-database";

const MIGRATION = "prisma/migrations/20261227204514_activity_labels/migration.sql";

let drop = async () => {};
let db;
let activities;
let catalog;
let options;
let queries;
let imports;
let idUser;
let running;

before(async () => {
  drop = await createTestDatabase();
  ({ db } = await import("@/lib/db"));
  activities = await import("@/features/fitness/activities/service");
  catalog = await import("@/features/fitness/catalog/service");
  options = await import("@/features/fitness/catalog/queries");
  queries = await import("@/features/fitness/activities/queries");
  imports = await import("@/features/fitness/import/service");
});
after(() => drop());

const addUser = async () =>
  (
    await db.user.create({
      data: {
        name: "Test",
        firstName: "Test",
        lastName: "",
        email: `${randomUUID()}@example.com`,
      },
    })
  ).id;
const addSport = (name, slug, uses = {}) =>
  catalog.saveEntry(idUser, "sports", null, { name, slug, ...uses });

// Every test has its own user, so they do not see each other's data.
beforeEach(async () => {
  idUser = await addUser();
  running = await addSport("Running", "running", { usesExercises: false });
});

const input = (values = {}) => ({
  name: null,
  idSport: running,
  idLocation: null,
  idLabels: [],
  date: "2026-01-05",
  startTime: null,
  endTime: null,
  timezone: null,
  duration: null,
  distance: 100,
  notes: null,
  exercises: [],
  recordings: [],
  ...values,
});
const saved = () => db.activity.findMany({ where: { idUser }, orderBy: { date: "asc" } });
/** Only one of the competing requests may win. The others lose for this reason. */
function assertOneWinner(results, reason) {
  const refused = results.filter((result) => result.status === "rejected");
  assert.equal(refused.length, results.length - 1);
  for (const { reason: error } of refused) {
    const issues = error.issues ?? [];
    assert.match([error.message, ...issues.map((i) => i.message)].join(), reason);
  }
}
/** The activity as the edit form gets it. */
const open = (id) => queries.getActivity(idUser, id);

/** Previews the import and accepts the defaults, except for `choices`. */
async function review(items, choices = {}) {
  const text = JSON.stringify({ activities: items });
  const { idImport, references } = await imports.describeImport(idUser, text);
  const resolutions = references.map(({ type, slug, id }) => ({
    type,
    slug,
    ...(id ? { action: "keep", id } : { action: "create", name: slug }),
    ...choices[slug],
  }));
  return { idImport, text, resolutions };
}

test("a repeated form is saved once and never hides changes", async () => {
  const id = randomUUID();
  await Promise.all([1, 2, 3].map(() => activities.saveNewActivity(idUser, id, input())));
  assert.equal((await saved()).length, 1);

  await assert.rejects(
    activities.saveNewActivity(idUser, id, input({ distance: 200 })),
    /different content/,
  );
  assert.equal((await saved())[0].distance?.toNumber(), 100);

  await db.activity.delete({ where: { id } });
  await assert.rejects(
    activities.saveNewActivity(idUser, id, input()),
    /has been deleted/,
  );
  assert.equal((await saved()).length, 0);
});

test("concurrent submissions with different content keep only one", async () => {
  const id = randomUUID();
  const results = await Promise.allSettled(
    [100, 200].map((distance) =>
      activities.saveNewActivity(idUser, id, input({ distance })),
    ),
  );
  assertOneWinner(results, /different content/);
  assert.equal((await saved()).length, 1);
});

test("a refused form can be corrected and submitted again", async () => {
  const id = randomUUID();
  await assert.rejects(
    activities.saveNewActivity(idUser, id, input({ startTime: "10:00" })),
  );
  await activities.saveNewActivity(idUser, id, input());
  assert.equal((await saved()).length, 1);
});

test("a repeated import reports that it added nothing", async () => {
  const confirmation = await review([
    { sport: "running", date: "2026-01-06" },
    { sport: "running", date: "2026-01-07" },
  ]);
  const confirm = () => imports.saveImport(idUser, confirmation);
  const results = await Promise.all([confirm(), confirm(), confirm()]);
  assert.equal(results.filter((result) => !result.alreadyImported).length, 1);
  assert.equal((await saved()).length, 2);

  await db.activity.delete({ where: { id: (await saved())[0].id } });
  assert.equal((await confirm()).alreadyImported, true);
  assert.equal((await saved()).length, 1);

  const text = confirmation.text.replace("2026-01-06", "2026-01-08");
  await assert.rejects(
    imports.saveImport(idUser, { ...confirmation, text }),
    /different content/,
  );
  assert.equal((await saved()).length, 1);
});

test("retrying a confirmation differs from validating again", async () => {
  const items = [{ sport: "jog", date: "2026-01-06" }];
  const first = await review(items);
  await imports.saveImport(idUser, first); // Suppose that this answer got lost.

  // Retrying works although the catalog now has the entry that it created.
  assert.equal((await imports.saveImport(idUser, first)).alreadyImported, true);
  assert.equal((await saved()).length, 1);

  // A new preview is a separate import, which is allowed but comes with a warning.
  const second = await review(items);
  assert.notEqual(second.idImport, first.idImport);
  const preview = await imports.describeImport(idUser, second.text);
  assert.deepEqual(
    findDuplicates(
      preview.activities,
      preview.saved,
      (type, slug) =>
        preview.references.find((item) => item.type === type && item.slug === slug).id,
    ),
    ["saved"],
  );
  assert.equal((await imports.saveImport(idUser, second)).alreadyImported, false);
  assert.equal((await saved()).length, 2);
});

test("forms, edits and imports calculate the same duration", async () => {
  const times = { startTime: "23:30", endTime: "00:15", timezone: "Europe/Belgrade" };
  const durations = async () => (await saved()).map((activity) => activity.duration);
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input(times));
  assert.deepEqual(await durations(), [2700]);
  await activities.updateActivity(idUser, id, 1, input({ ...times, duration: 2400 }));
  assert.deepEqual(await durations(), [2400]);
  await activities.updateActivity(idUser, id, 2, input({ ...times, endTime: "00:30" }));
  assert.deepEqual(await durations(), [3600]);

  const recordings = [{ device: "watch", startTime: "23:31", endTime: "00:10" }];
  const item = { sport: "running", date: "2026-01-06", ...times, recordings };
  const reviewed = await review([item, { ...item, date: "2026-01-07", duration: 2400 }]);
  const preview = await imports.describeImport(idUser, reviewed.text);
  assert.deepEqual(
    preview.activities.map((a) => a.savedDuration),
    [2700, 2400],
  );
  await imports.saveImport(idUser, reviewed);
  assert.deepEqual(await durations(), [3600, 2700, 2400]);
  const recorded = await db.activityRecording.findMany({ where: { idUser } });
  assert.deepEqual(
    recorded.map((recording) => recording.duration),
    [null, null],
  );

  // Knowing the breaks later does not make it a different activity.
  const again = await imports.describeImport(
    idUser,
    JSON.stringify({ activities: [{ ...item, duration: 2000 }] }),
  );
  assert.deepEqual(
    findDuplicates(again.activities, again.saved, () => running),
    ["saved"],
  );
});

test("an import stops when a slug changed its meaning", async () => {
  const refuses = async (confirmation) => {
    await assert.rejects(imports.saveImport(idUser, confirmation), /catalog has changed/);
    assert.equal((await saved()).length, 0);
    assert.equal(await db.location.count({ where: { idUser } }), 0);
  };
  const jog = { sport: "jog", date: "2026-01-08", location: "park" };

  // The slug was unknown and got an entry after the user had chosen another one.
  const mapped = await review([jog], { jog: { action: "map", id: running } });
  const created = await review([jog]);
  const idJog = await addSport("Jog", "jog");
  await refuses(mapped);
  await refuses(created);

  // The slug was known and now belongs to another entry, or to none.
  const kept = await review([jog]);
  await catalog.saveEntry(idUser, "sports", idJog, { slug: "slow-jog" });
  await refuses(kept);
  await addSport("Another jog", "jog");
  await refuses(kept);

  const conflicting = await review([jog]);
  conflicting.resolutions.push({
    type: "sports",
    slug: "jog",
    action: "map",
    id: running,
  });
  await assert.rejects(imports.saveImport(idUser, conflicting), /two choices/);

  await imports.saveImport(idUser, await review([jog]));
  assert.equal((await saved()).length, 1);
});

test("an import cannot use another user's entries", async () => {
  const other = await db.sport.create({
    data: { idUser: await addUser(), name: "Private", slug: "private" },
  });
  const confirmation = await review(
    [{ sport: "jog", date: "2026-01-08", location: "park" }],
    { jog: { action: "map", id: other.id } },
  );
  await assert.rejects(imports.saveImport(idUser, confirmation), /problems/);
  assert.equal(await db.location.count({ where: { idUser } }), 0);
});

test("a sport keeps accepting its activities when its slug changes", async () => {
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input());
  await catalog.saveEntry(idUser, "sports", running, { name: "R", slug: "stretching" });
  await activities.updateActivity(idUser, id, 1, input({ notes: "Edited" }));

  await assert.rejects(
    catalog.saveEntry(idUser, "sports", running, { usesDistance: false }),
    /1 activity of this sport has a distance/,
  );
  await db.activity.delete({ where: { id } });
  await catalog.saveEntry(idUser, "sports", running, { usesDistance: false });
  await assert.rejects(activities.saveNewActivity(idUser, randomUUID(), input()));
});

test("a sport cannot lose a field while an activity uses it", async () => {
  for (let round = 0; round < 15; round += 1) {
    const idSport = await addSport("Hike", `hike-${round}`);
    const results = await Promise.allSettled([
      activities.saveNewActivity(idUser, randomUUID(), input({ idSport })),
      catalog.saveEntry(idUser, "sports", idSport, { usesDistance: false }),
    ]);
    assertOneWinner(results, /does not use a distance|1 activity of this sport/);
    const { usesDistance } = await db.sport.findUnique({ where: { id: idSport } });
    const count = await db.activity.count({ where: { idSport } });
    assert.deepEqual([usesDistance, count], usesDistance ? [true, 1] : [false, 0]);
  }
});

test("the database refuses references to another user's data", async () => {
  const other = await addUser();
  const own = { idUser, name: "Own", slug: "own" };
  const foreign = { idUser: other, name: "Foreign", slug: "foreign" };
  const activity = { idUser, idSport: running, date: new Date("2026-01-05") };
  const { id: idActivity } = await db.activity.create({ data: activity });
  const sport = await db.sport.create({ data: foreign });
  const location = await db.location.create({ data: foreign });
  const exercise = await db.exercise.create({ data: foreign });
  const device = await db.device.create({ data: foreign });
  const label = await db.label.create({ data: foreign });
  const violation = { code: "P2003" };

  await assert.rejects(
    db.activity.create({ data: { ...activity, idSport: sport.id } }),
    violation,
  );
  await assert.rejects(
    db.activity.create({ data: { ...activity, idLocation: location.id } }),
    violation,
  );
  for (const owner of [idUser, other]) {
    const item = { idUser: owner, idActivity };
    await assert.rejects(
      db.activityExercise.create({
        data: { ...item, idExercise: exercise.id, position: 0 },
      }),
      violation,
    );
    await assert.rejects(
      db.activityRecording.create({ data: { ...item, idDevice: device.id } }),
      violation,
    );
    await assert.rejects(
      db.activityLabel.create({ data: { ...item, idLabel: label.id } }),
      violation,
    );
  }
  const ownExercise = await db.exercise.create({ data: own });
  await db.activityExercise.create({
    data: { idUser, idActivity, idExercise: ownExercise.id, position: 0 },
  });
});

test("the database refuses impossible measurements", async () => {
  const start = new Date("2026-01-05T10:00:00Z");
  const end = new Date("2026-01-05T11:00:00Z");
  const base = { idUser, idSport: running, date: new Date("2026-01-05") };
  const refuses = (query) => assert.rejects(query, /check|constraint/i);

  for (const values of [
    { duration: -1 },
    { distance: 0 },
    { startedAt: start },
    { startedAt: end, endedAt: start, timezone: "UTC" },
  ]) {
    await refuses(db.activity.create({ data: { ...base, ...values } }));
  }

  const { id: idActivity } = await db.activity.create({
    data: { ...base, startedAt: start, endedAt: end, timezone: "UTC", duration: 1 },
  });
  const device = await db.device.create({ data: { idUser, name: "W", slug: "w" } });
  await refuses(db.$executeRaw`UPDATE "Activity" SET "distance" = 'NaN'`);
  const recording = { idUser, idActivity, idDevice: device.id };
  for (const values of [
    { duration: 0 },
    { calories: -1 },
    { averageHeartRate: 19 },
    { averageHeartRate: 261 },
    { startedAt: end, endedAt: start },
  ]) {
    await refuses(db.activityRecording.create({ data: { ...recording, ...values } }));
  }
  await db.activityRecording.create({ data: { ...recording, averageHeartRate: 120 } });

  const exercise = await db.exercise.create({ data: { idUser, name: "E", slug: "e" } });
  const { id: idActivityExercise } = await db.activityExercise.create({
    data: { idUser, idActivity, idExercise: exercise.id, position: 0 },
  });
  for (const values of [{ reps: 0 }, { weight: -1 }, { position: -1 }]) {
    await refuses(
      db.activityExerciseSet.create({
        data: { idActivityExercise, position: 0, reps: 1, ...values },
      }),
    );
  }
  await db.activityExerciseSet.create({
    data: { idActivityExercise, position: 0, reps: 1 },
  });
  await refuses(db.$executeRaw`UPDATE "ActivityExerciseSet" SET "weight" = 'NaN'`);
});

test("an edit of an older version replaces nothing", async () => {
  const entry = (type, slug) =>
    catalog.saveEntry(idUser, type, null, { name: slug, slug });
  const idSport = await addSport("Circuit", "circuit");
  const idExercise = await entry("exercises", "row");
  const idDevice = await entry("devices", "watch");
  const values = (notes, reps) =>
    input({
      idSport,
      notes,
      exercises: [{ idExercise, notes: null, sets: [{ reps, weight: 20 }] }],
      recordings: [
        {
          idDevice,
          startTime: null,
          endTime: null,
          duration: reps,
          calories: null,
          averageHeartRate: null,
        },
      ],
    });
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, values("Original", 1));
  const opened = await open(id);
  assert.equal(opened.revision, 1);

  await activities.updateActivity(idUser, id, opened.revision, values("Corrected", 2));
  const corrected = await open(id);
  assert.equal(corrected.revision, 2);

  // The other tab, and the same request again after its answer was lost.
  for (const stale of [values("Original", 3), values("Corrected", 2)]) {
    await assert.rejects(
      activities.updateActivity(idUser, id, opened.revision, stale),
      /has changed since you opened it/,
    );
    // Including the ids of the exercises, sets and recordings.
    assert.deepEqual(await open(id), corrected);
  }

  await activities.updateActivity(idUser, id, 2, values("Again", 4));
  assert.equal((await open(id)).notes, "Again");

  await db.activity.delete({ where: { id } });
  await assert.rejects(
    activities.updateActivity(idUser, id, 3, values("Late", 5)),
    /no longer exists/,
  );
});

test("of several simultaneous edits only one is saved", async () => {
  const idSport = await addSport("Circuit", "circuit");
  const idExercise = await catalog.saveEntry(idUser, "exercises", null, {
    name: "Row",
    slug: "row",
  });
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input({ idSport }));
  const edit = (revision, n) => {
    const sets = [{ reps: n, weight: null }];
    const exercises = Array.from({ length: n }, () => ({
      idExercise,
      notes: null,
      sets,
    }));
    const values = input({ idSport, notes: `Edit ${n}`, exercises });
    return activities.updateActivity(idUser, id, revision, values);
  };
  for (let revision = 1; revision <= 8; revision += 1) {
    const results = await Promise.allSettled([1, 2, 3].map((n) => edit(revision, n)));
    assertOneWinner(results, /has changed since you opened it/);
    const winner = results.findIndex((result) => result.status === "fulfilled") + 1;
    const activity = await open(id);
    assert.equal(activity.revision, revision + 1);
    assert.equal(activity.notes, `Edit ${winner}`);
    assert.deepEqual(
      activity.exercises.map((item) => item.sets.map((set) => set.reps)),
      Array.from({ length: winner }, () => [winner]),
    );
  }
});

test("another user cannot edit an activity", async () => {
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input());
  const owner = idUser;
  idUser = await addUser();
  const idSport = await addSport("Running", "running");
  await assert.rejects(
    activities.updateActivity(idUser, id, 1, input({ idSport })),
    /no longer exists/,
  );
  assert.equal((await queries.getActivity(owner, id)).revision, 1);
});

test("text comes back exactly as it was saved", async () => {
  const text = "Šetnja, đak — 漢字 👨‍👩‍👧 e\u0301\nIl a dit « ça »";
  const confirmation = await review(
    [{ sport: "walk", date: "2026-01-06", name: "Čaj ☕", notes: text }],
    { walk: { action: "create", name: "Šetnja 🚶" } },
  );
  await imports.saveImport(idUser, confirmation);
  const [{ id }] = await saved();
  const { name, notes, sport } = await open(id);
  assert.deepEqual([name, notes, sport.name], ["Čaj ☕", text, "Šetnja 🚶"]);

  for (const notes of ["a\0b", "a\uD800b"]) {
    await assert.rejects(
      review([{ sport: "running", date: "2026-01-07", notes }]),
      (error) => error.issues[0].path === "Activity 1 (running) › notes",
    );
  }
});

test("search finds the literal text and pages stay in range", async () => {
  const list = async (values) => {
    const filters = queries.activityFiltersSchema.parse(values);
    const { activities: rows, pageCount } = await queries.listActivities(idUser, filters);
    return { names: rows.map((row) => row.name).sort(), pageCount };
  };
  const names = ["100% effort", "100 effort", "leg_day", "legsday", "a\\b", "ab"];
  for (const name of names) {
    await activities.saveNewActivity(idUser, randomUUID(), input({ name }));
  }
  const search = async (q) => (await list({ q })).names;
  assert.deepEqual(await search("%"), ["100% effort"]);
  assert.deepEqual(await search("leg_day"), ["leg_day"]);
  assert.deepEqual(await search("\\"), ["a\\b"]);
  assert.deepEqual(await search("EFFORT"), ["100 effort", "100% effort"]);
  // A longer text is cut off like in the search field, instead of being ignored.
  assert.deepEqual(await search("x".repeat(300)), []);
  // PostgreSQL would refuse the whole query.
  assert.equal((await search("a\0")).length, names.length);
  assert.deepEqual(await list({ page: "7" }), { names: [], pageCount: 1 });
});

test("catalog queries return only the requested types", async () => {
  await catalog.saveEntry(idUser, "devices", null, { name: "W", slug: "w", model: "S" });
  const types = async (...args) =>
    Object.keys(await options.getCatalogOptions(idUser, ...args)).sort();
  assert.deepEqual(await types(["sports"]), ["sports"]);
  assert.deepEqual(await types(), [
    "devices",
    "exercises",
    "labels",
    "locations",
    "sports",
  ]);
  const { devices, sports } = await options.getCatalogOptions(idUser);
  assert.deepEqual(Object.keys(devices[0]).sort(), ["id", "name", "slug"]);
  assert.equal(sports[0].usesExercises, false);

  await activities.saveNewActivity(idUser, randomUUID(), input());
  const [sport] = await options.listCatalogEntries(idUser, "sports");
  assert.deepEqual([sport.slug, sport.usageCount], ["running", 1]);
  const [device] = await options.listCatalogEntries(idUser, "devices");
  assert.deepEqual([device.model, device.usageCount], ["S", 0]);

  const text = JSON.stringify({ activities: [{ sport: "running", date: "2026-01-06" }] });
  const preview = await imports.describeImport(idUser, text);
  assert.deepEqual(Object.keys(preview.options), ["sports"]);
});

test("a sport keeps its color, and a new one gets the default", async () => {
  const colors = async () =>
    (await options.listCatalogEntries(idUser, "sports")).map(({ color }) => color);
  assert.deepEqual(await colors(), [DEFAULT_COLOR]);

  await catalog.saveEntry(idUser, "sports", running, { color: "#22C55E" });
  await catalog.saveEntry(idUser, "sports", running, { name: "Run" });
  assert.deepEqual(await colors(), ["#22C55E"]);

  await activities.saveNewActivity(idUser, randomUUID(), input());
  const filters = queries.activityFiltersSchema.parse({});
  const [{ sport }] = (await queries.listActivities(idUser, filters)).activities;
  assert.deepEqual(sport, { name: "Run", slug: "running", color: "#22C55E" });

  for (const color of ["red", "#22c55e", "#22C55E80", "#22C55E;"]) {
    await assert.rejects(
      catalog.saveEntry(idUser, "sports", running, { color }),
      /Sport_color_check/,
    );
  }
});

test("a stale deletion preserves the newer version", async () => {
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input());
  await activities.updateActivity(idUser, id, 1, input({ notes: "Corrected" }));
  const corrected = await open(id);

  await assert.rejects(activities.removeActivity(idUser, id, 1), /was not deleted/);
  assert.deepEqual(await open(id), corrected);
  await assert.rejects(
    activities.removeActivity(await addUser(), id, 2),
    /no longer exists/,
  );
  assert.deepEqual(await open(id), corrected);

  await activities.removeActivity(idUser, id, 2);
  assert.equal(await open(id), null);
  // The same request again, after its answer was lost.
  await assert.rejects(activities.removeActivity(idUser, id, 2), /no longer exists/);
});

test("of a simultaneous edit and deletion only one succeeds", async () => {
  const idSport = await addSport("Circuit", "circuit");
  const idExercise = await catalog.saveEntry(idUser, "exercises", null, {
    name: "Row",
    slug: "row",
  });
  const sets = [{ reps: 5, weight: null }];
  const values = (notes) =>
    input({ idSport, notes, exercises: [{ idExercise, notes: null, sets }] });
  const ids = Array.from({ length: 12 }, () => randomUUID());
  for (const id of ids) await activities.saveNewActivity(idUser, id, values("Original"));

  for (const [index, id] of ids.entries()) {
    const requests = [
      () => activities.updateActivity(idUser, id, 1, values("Edited")),
      () => activities.removeActivity(idUser, id, 1),
    ];
    if (index % 2) requests.reverse();
    const results = await Promise.allSettled(requests.map((send) => send()));
    assertOneWinner(results, /was not deleted|no longer exists/);
    const isEdited = results[index % 2].status === "fulfilled";
    const activity = await open(id);
    assert.equal(activity?.notes ?? null, isEdited ? "Edited" : null);
    const rows = await db.activityExercise.count({ where: { idActivity: id } });
    assert.equal(rows, isEdited ? 1 : 0);
  }
});

test("a deletion that waits for an edit finds the new version", async () => {
  const id = randomUUID();
  await activities.saveNewActivity(idUser, id, input());
  let deletion;
  await db.$transaction(async (tx) => {
    await tx.activity.update({ where: { id }, data: { revision: 2, notes: "Edited" } });
    // Attached at once, because it is refused before anything awaits it.
    deletion = Promise.allSettled([activities.removeActivity(idUser, id, 1)]);
    const isWaiting = async () => {
      const [{ count }] = await tx.$queryRaw`
        SELECT count(*)::int FROM pg_stat_activity
        WHERE datname = current_database() AND wait_event_type = 'Lock'`;
      return count > 0;
    };
    while (!(await isWaiting())) await new Promise((resolve) => setTimeout(resolve, 10));
  });
  const [{ status, reason }] = await deletion;
  assert.equal(status, "rejected");
  assert.match(reason.message, /was not deleted/);
  assert.equal((await open(id)).notes, "Edited");
});

test("a long search is never cut in the middle of a character", async () => {
  const search = async (q) => {
    const filters = queries.activityFiltersSchema.parse({ q });
    return [filters.q, (await queries.listActivities(idUser, filters)).totals.count];
  };
  const text = "x".repeat(199);
  await activities.saveNewActivity(idUser, randomUUID(), input({ notes: text }));
  await activities.saveNewActivity(idUser, randomUUID(), input({ notes: "Other" }));
  // The emoji takes two units, so the limit of 200 falls between them.
  assert.deepEqual(await search(`${text}💪`), [text, 1]);
  assert.deepEqual(await search(`${text}💪 and more`), [text, 1]);
  // One that fits is kept whole.
  const fits = `${"x".repeat(198)}💪`;
  assert.deepEqual(await search(fits), [fits, 0]);
  assert.deepEqual(await search(`${fits}x`), [fits, 0]);
  // Malformed text is still ignored, not repaired.
  assert.deepEqual(await search("x\uD83D"), [undefined, 2]);
});

const addDevice = (slug) =>
  catalog.saveEntry(idUser, "devices", null, { name: slug, slug });
const recording = (idDevice, calories) => ({
  idDevice,
  startTime: null,
  endTime: null,
  duration: null,
  calories,
  averageHeartRate: null,
});
const save = (values) => activities.saveNewActivity(idUser, randomUUID(), input(values));
const list = (values = {}) =>
  queries.listActivities(idUser, queries.activityFiltersSchema.parse(values));

test("totals count the calories of several devices once", async () => {
  const [watch, strap] = [await addDevice("watch"), await addDevice("strap")];
  const recordings = (...items) => items.map((item) => recording(...item));
  // Two devices measured the same activity.
  await save({ recordings: recordings([watch, 300], [strap, 320]) });
  // The watch recorded it in two parts.
  await save({ recordings: recordings([watch, 100], [watch, 50], [strap, 120]) });
  // One device did not measure calories, the other measured none.
  await save({ recordings: recordings([watch, null], [strap, 0]) });
  await save({ recordings: recordings([watch, null]) });
  await save({});

  const { totals } = await list();
  assert.deepEqual(totals.calories, { sum: 470, known: 3 });
  const { days } = await list({ view: "days" });
  assert.equal(days[0].totals.calories, 470);
});

test("totals tell a missing value from a zero", async () => {
  const watch = await addDevice("watch");
  await save({ date: "2026-01-05", distance: null });
  assert.deepEqual((await list()).totals, {
    count: 1,
    duration: { sum: null, known: 0 },
    distance: { sum: null, known: 0 },
    calories: { sum: null, known: 0 },
  });

  await save({
    date: "2026-01-06",
    duration: 90,
    distance: null,
    recordings: [recording(watch, 0)],
  });
  const { totals, days } = await list({ view: "days" });
  assert.deepEqual(totals, {
    count: 2,
    duration: { sum: 90, known: 1 },
    distance: { sum: null, known: 0 },
    calories: { sum: 0, known: 1 },
  });
  assert.deepEqual(
    days.map((day) => day.totals),
    [
      { duration: 90, distance: null, calories: 0 },
      { duration: null, distance: null, calories: null },
    ],
  );
});

test("totals follow the filters and ignore other users", async () => {
  const cycling = await addSport("Cycling", "cycling", { usesExercises: false });
  await save({ date: "2025-12-31", distance: 1 });
  await save({ date: "2026-01-01", distance: 10.1, name: "Easy" });
  await save({ date: "2026-01-31", distance: 100.2 });
  await save({ date: "2026-02-01", distance: 1000 });
  await save({ date: "2026-01-15", distance: 10_000, idSport: cycling });
  const january = { from: "2026-01-01", to: "2026-01-31" };
  const distance = async (values) => (await list(values)).totals.distance.sum;
  assert.equal(await distance({}), 11_111.3);
  assert.equal(await distance(january), 10_110.3);
  assert.equal(await distance({ ...january, sport: "running" }), 110.3);
  assert.equal(await distance({ ...january, q: "easy", view: "days" }), 10.1);
  assert.equal(await distance({ q: "nothing" }), null);

  idUser = await addUser();
  assert.equal((await list()).totals.count, 0);
  assert.deepEqual((await list({ view: "days" })).days, []);
});

test("the grouped view never splits a day and has the totals of the list", async () => {
  const counts = [
    ["2026-01-09", 20],
    ["2026-01-08", 5],
    ["2026-01-07", 1],
    ["2026-01-06", 30],
    ["2026-01-05", 2],
  ];
  const { id: idSport } = await db.sport.findFirst({ where: { idUser } });
  await db.activity.createMany({
    data: counts.flatMap(([date, count]) =>
      Array.from({ length: count }, () => ({
        idUser,
        idSport,
        date: new Date(date),
        duration: 60,
        distance: 0.1,
      })),
    ),
  });
  const pages = await Promise.all(
    [1, 2, 3, 4, 5].map((page) => list({ view: "days", page })),
  );
  assert.deepEqual(
    pages.map(({ days }) => days.map((day) => [day.date, day.activities.length])),
    [counts.slice(0, 2), counts.slice(2, 3), counts.slice(3, 4), counts.slice(4), []],
  );
  assert.deepEqual(pages[2].days[0].totals, {
    duration: 1800,
    distance: 3,
    calories: null,
  });

  const flat = await list({ page: 3 });
  assert.equal(flat.activities.length, 8);
  assert.equal(flat.pageCount, 3);
  for (const { totals, pageCount } of pages) {
    assert.deepEqual(totals, flat.totals);
    assert.equal(pageCount, 4);
  }
  assert.equal(flat.totals.count, 58);
  assert.equal(flat.totals.distance.sum, 5.8);
});

test("a period replaces the dates in the address", () => {
  const parse = (values) => queries.activityFiltersSchema.parse(values);
  const dates = { from: "2026-01-01", to: "2026-01-31" };
  assert.equal(parse({ ...dates, period: "week" }).from, undefined);
  assert.equal(parse({ ...dates, period: "decade" }).from, dates.from);
  assert.equal(parse({ view: "weeks" }).view, undefined);
});

test("the calendar has every day of the month, but only matching activities", async () => {
  const cycling = await addSport("Cycling", "cycling", { usesExercises: false });
  const { id: idSport } = await db.sport.findFirst({
    where: { idUser, id: { not: cycling } },
  });
  // More than a page of the list.
  await db.activity.createMany({
    data: Array.from({ length: 40 }, (_, index) => ({
      idUser,
      idSport: index % 10 ? idSport : cycling,
      date: new Date(Date.UTC(2026, 0, 31 + (index % 30))),
      duration: 60,
    })),
  });
  const month = { view: "calendar", from: "2026-02-01", to: "2026-02-28" };
  const february = await queries.listActivities(idUser, month);
  assert.equal(february.days.length, 28);
  assert.equal(february.totals.count, 37);
  assert.equal(february.totals.duration.sum, 37 * 60);
  assert.equal(
    february.days.reduce((sum, day) => sum + day.totals.duration, 0),
    february.totals.duration.sum,
  );
  const filtered = await queries.listActivities(idUser, { ...month, sport: "cycling" });
  assert.deepEqual(
    filtered.days.map((day) => [day.date, day.activities.length]),
    [
      ["2026-02-20", 1],
      ["2026-02-10", 1],
    ],
  );
  assert.equal(filtered.totals.count, 2);
});

test("the address keeps the period and the month, but only one kind of each", () => {
  const parse = (values) => queries.activityFiltersSchema.parse(values);
  const both = parse({ view: "calendar", period: "week", month: "2026-02" });
  assert.deepEqual([both.period, both.month], ["week", "2026-02"]);
  const day = { view: "calendar", day: "2026-03-05", month: "2026-02" };
  assert.equal(parse(day).month, undefined);
  for (const month of ["2026-13", "2026-2", "0000-01", "1899-12", "x"]) {
    assert.equal(parse({ view: "calendar", month }).month, undefined);
  }
  for (const value of ["0000-01-01", "2026-02-30"]) {
    assert.equal(parse({ view: "calendar", day: value }).day, undefined);
    assert.equal(parse({ from: value }).from, undefined);
  }
});

const addLabel = (slug, values = {}) =>
  catalog.saveEntry(idUser, "labels", null, { name: slug, slug, ...values });
const labelsOf = async (id) => (await open(id)).labels.map((label) => label.slug);

test("an activity has each of its labels once, and an edit replaces them", async () => {
  const [stress, pain, fatigue] = [
    await addLabel("stress"),
    await addLabel("pain", { color: "#F97316" }),
    await addLabel("fatigue"),
  ];
  const id = randomUUID();
  const idLabels = [stress, pain, stress];
  await activities.saveNewActivity(idUser, id, input({ idLabels }));
  assert.deepEqual((await open(id)).labels, [
    { id: pain, name: "pain", slug: "pain", color: "#F97316" },
    { id: stress, name: "stress", slug: "stress", color: DEFAULT_COLOR },
  ]);
  await assert.rejects(
    db.activityLabel.create({ data: { idUser, idActivity: id, idLabel: pain } }),
    { code: "P2002" },
  );

  await activities.updateActivity(idUser, id, 1, input({ idLabels: [pain, fatigue] }));
  assert.deepEqual(await labelsOf(id), ["fatigue", "pain"]);
  await assert.rejects(
    activities.updateActivity(idUser, id, 1, input({ idLabels: [stress] })),
    /has changed since you opened it/,
  );
  assert.deepEqual(await labelsOf(id), ["fatigue", "pain"]);

  await activities.updateActivity(idUser, id, 2, input());
  assert.deepEqual(await labelsOf(id), []);
});

test("another user's label can be neither used nor changed", async () => {
  const owner = idUser;
  const foreign = await addLabel("private");
  idUser = await addUser();
  const own = await addLabel("private");
  const idSport = await addSport("Running", "running");
  const values = (idLabels) => input({ idSport, idLabels });
  const refused = (error) => error.issues.some((issue) => issue.path === "idLabels");

  const id = randomUUID();
  await assert.rejects(
    activities.saveNewActivity(idUser, id, values([own, foreign])),
    refused,
  );
  await activities.saveNewActivity(idUser, id, values([own]));
  await assert.rejects(
    activities.updateActivity(idUser, id, 1, values([foreign])),
    refused,
  );
  assert.deepEqual((await open(id)).labels[0].id, own);

  const gone = /no longer exists/;
  await assert.rejects(
    catalog.saveEntry(idUser, "labels", foreign, { name: "Mine" }),
    gone,
  );
  await assert.rejects(catalog.deleteEntry(idUser, "labels", foreign), gone);
  const { labels } = await options.getCatalogOptions(idUser, ["labels"]);
  assert.deepEqual(
    labels.map((label) => label.id),
    [own],
  );

  // Both users have a label with this slug.
  assert.equal((await list({ label: "private" })).totals.count, 1);
  idUser = owner;
  assert.equal((await list({ label: "private" })).totals.count, 0);
});

test("a label in use can be edited but not deleted", async () => {
  const pain = await addLabel("pain");
  const unused = await addLabel("unused");
  const ids = [randomUUID(), randomUUID()];
  for (const id of ids) {
    await activities.saveNewActivity(idUser, id, input({ idLabels: [pain] }));
  }
  const usage = async () =>
    (await options.listCatalogEntries(idUser, "labels")).map((label) => [
      label.slug,
      label.usageCount,
    ]);
  assert.deepEqual(await usage(), [
    ["pain", 2],
    ["unused", 0],
  ]);

  await assert.rejects(addLabel("pain"), /already uses this slug/);
  await assert.rejects(
    catalog.saveEntry(idUser, "labels", pain, { color: "red" }),
    /Label_color_check/,
  );
  const changed = { name: "Knee pain", slug: "knee-pain", color: "#EF4444" };
  await catalog.saveEntry(idUser, "labels", pain, changed);
  assert.deepEqual((await open(ids[0])).labels, [{ id: pain, ...changed }]);

  await catalog.deleteEntry(idUser, "labels", unused);
  await assert.rejects(
    catalog.deleteEntry(idUser, "labels", pain),
    /is used by an activity/,
  );
  // Deleting the activities frees the label, and does not delete it.
  await activities.removeActivity(idUser, ids[0], 1);
  await activities.updateActivity(idUser, ids[1], 1, input());
  assert.deepEqual(await usage(), [["knee-pain", 0]]);
  await catalog.deleteEntry(idUser, "labels", pain);
  assert.deepEqual(await usage(), []);
});

test("the label filter gives the same totals in every view", async () => {
  const [pain, stress] = [await addLabel("pain"), await addLabel("stress")];
  const [watch, strap] = [await addDevice("watch"), await addDevice("strap")];
  const cycling = await addSport("Cycling", "cycling", { usesExercises: false });
  const recordings = [recording(watch, 300), recording(strap, 320)];
  // Several labels must not count an activity more than once.
  const both = { idLabels: [pain, stress], duration: 60, recordings };
  await save({ ...both, date: "2026-02-01" });
  await save({ ...both, date: "2026-02-01", idLabels: [stress] });
  await save({ ...both, date: "2026-02-02", idSport: cycling });
  await save({ ...both, date: "2026-02-02", idLabels: [] });
  await save({ ...both, date: "2026-03-01" });

  const expected = {
    count: 2,
    duration: { sum: 120, known: 2 },
    distance: { sum: 200, known: 2 },
    calories: { sum: 640, known: 2 },
  };
  const february = { from: "2026-02-01", to: "2026-02-28" };
  for (const view of [undefined, "days", "calendar"]) {
    const { totals, days, activities: rows } = await list({
      ...february,
      view,
      label: "pain",
    });
    assert.deepEqual(totals, expected);
    const shown = rows ?? days.flatMap((day) => day.activities);
    assert.deepEqual(
      shown.map((activity) => [
        activity.date,
        activity.labels.map((label) => label.slug),
      ]),
      [
        ["2026-02-02", ["pain", "stress"]],
        ["2026-02-01", ["pain", "stress"]],
      ],
    );
    if (!days) continue;
    assert.deepEqual(days[0].totals, { duration: 60, distance: 100, calories: 320 });
  }
  const count = async (values) => (await list(values)).totals.count;
  assert.equal(await count({ label: "stress" }), 4);
  assert.equal(await count({ label: "stress", sport: "cycling" }), 1);
  assert.equal(await count({ q: "PAIN" }), 3);
  assert.equal(await count({ label: "unknown" }), 0);
});

test("pages follow the label filter", async () => {
  const pain = await addLabel("pain");
  const rows = Array.from({ length: 60 }, (_, index) => ({
    id: randomUUID(),
    idUser,
    idSport: running,
    date: new Date(Date.UTC(2026, 0, 1 + (index % 30))),
  }));
  await db.activity.createMany({ data: rows });
  await db.activityLabel.createMany({
    data: rows
      .filter((_, index) => index % 2)
      .map(({ id }) => ({ idUser, idActivity: id, idLabel: pain })),
  });
  for (const view of [undefined, "days"]) {
    const pages = [];
    for (const page of [1, 2, 3]) pages.push(await list({ label: "pain", view, page }));
    const ids = pages.flatMap(({ activities: items, days }) =>
      (items ?? days.flatMap((day) => day.activities)).map((activity) => activity.id),
    );
    assert.equal(ids.length, 30);
    assert.equal(new Set(ids).size, 30);
    for (const { totals, pageCount } of pages) {
      assert.deepEqual([totals.count, pageCount], [30, 2]);
    }
  }
});

test("an import uses, creates and maps labels", async () => {
  const pain = await addLabel("pain", { color: "#F97316" });
  const item = { sport: "running", date: "2026-01-06" };
  const confirmation = await review(
    [
      { ...item, labels: ["sore-knee", "pain", "new-shoes", "pain"] },
      { ...item, date: "2026-01-07", labels: ["new-shoes"] },
      { ...item, date: "2026-01-08" },
    ],
    {
      "sore-knee": { action: "map", id: pain },
      "new-shoes": { action: "create", name: "New shoes" },
    },
  );
  await imports.saveImport(idUser, confirmation);
  const ids = (await saved()).map((activity) => activity.id);
  assert.deepEqual(await Promise.all(ids.map(labelsOf)), [
    ["new-shoes", "pain"],
    ["new-shoes"],
    [],
  ]);
  const entries = await options.listCatalogEntries(idUser, "labels");
  assert.deepEqual(
    entries.map(({ name, color, usageCount }) => [name, color, usageCount]),
    [
      ["New shoes", DEFAULT_COLOR, 2],
      ["pain", "#F97316", 1],
    ],
  );
  assert.equal((await imports.saveImport(idUser, confirmation)).alreadyImported, true);
  assert.equal((await saved()).length, 3);
});

test("an import refuses labels that changed or belong to another user", async () => {
  const item = { sport: "running", date: "2026-01-06", labels: ["pain"] };
  const pain = await addLabel("pain");
  const kept = await review([item]);
  await catalog.deleteEntry(idUser, "labels", pain);
  await assert.rejects(imports.saveImport(idUser, kept), /catalog has changed/);

  const { id: foreign } = await db.label.create({
    data: { idUser: await addUser(), name: "Private", slug: "private" },
  });
  const mapped = await review([item], { pain: { action: "map", id: foreign } });
  await assert.rejects(imports.saveImport(idUser, mapped), /problems/);
  assert.equal((await saved()).length, 0);
});

test("the migration gives existing accounts the initial labels", async () => {
  const idActivity = randomUUID();
  await activities.saveNewActivity(idUser, idActivity, input());
  const users = await db.user.findMany({ select: { id: true } });
  const before = await db.activity.findMany({ orderBy: { id: "asc" } });
  await db.$executeRaw`DROP TABLE "ActivityLabel", "Label"`;

  const sql = await readFile(MIGRATION, "utf8");
  // The driver sends one statement at a time, which a DO block is.
  const body = sql.replaceAll(/^(BEGIN|COMMIT);$/gm, "");
  await db.$executeRawUnsafe(`DO $migration$ BEGIN ${body} END $migration$`);

  const bySlug = (a, b) => (a.slug < b.slug ? -1 : 1);
  for (const { id } of users) {
    const labels = await db.label.findMany({
      where: { idUser: id },
      select: { name: true, slug: true, color: true },
    });
    assert.deepEqual(labels.toSorted(bySlug), INITIAL_LABELS.toSorted(bySlug));
  }
  assert.deepEqual(await db.activity.findMany({ orderBy: { id: "asc" } }), before);
  assert.equal(await db.activityLabel.count(), 0);
});
