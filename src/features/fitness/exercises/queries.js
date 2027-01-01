import "server-only";

import { z } from "zod";

import { PAGE_SIZE, urlSchema } from "@/features/fitness/activities/queries";
import {
  findHeaviestSet,
  getRecords,
  getSetTotals,
} from "@/features/fitness/exercises/metrics";
import { toIsoDate } from "@/lib/datetime";
import { db } from "@/lib/db";
import { escapeLike } from "@/lib/search";

export const exerciseListSchema = urlSchema.pick({ q: true, page: true });
export const exerciseHistorySchema = urlSchema.pick({ period: true, page: true });

const paginate = (items, page) => ({
  pageCount: Math.max(1, Math.ceil(items.length / PAGE_SIZE)),
  items: items.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
});

/**
 * The sessions of each of these exercises, oldest first. A session is one activity with
 * the exercise, which can contain it more than once: `entries` has each occurrence, and
 * `sets` the sets of all of them.
 */
async function findSessions(idUser, idExercises) {
  const rows = await db.activityExercise.findMany({
    where: { idUser, idExercise: { in: idExercises } },
    // The reverse of the order on the Activities page.
    orderBy: [
      { activity: { date: "asc" } },
      { activity: { startedAt: { sort: "asc", nulls: "first" } } },
      { activity: { createdAt: "asc" } },
      { activity: { id: "asc" } },
      { position: "asc" },
    ],
    select: {
      id: true,
      idExercise: true,
      notes: true,
      activity: {
        select: { id: true, name: true, date: true, sport: { select: { name: true } } },
      },
      sets: {
        orderBy: { position: "asc" },
        select: { id: true, reps: true, weight: true },
      },
    },
  });
  const toEntry = ({ id, notes, sets }) => ({
    id,
    notes,
    sets: sets.map((set) => ({ ...set, weight: set.weight?.toNumber() ?? null })),
  });
  const toSession = (items) => {
    const [{ activity }] = items;
    const entries = items.map(toEntry);
    return {
      id: activity.id,
      name: activity.name ?? activity.sport.name,
      date: toIsoDate(activity.date),
      entries,
      sets: entries.flatMap((entry) => entry.sets),
    };
  };
  const byExercise = Map.groupBy(rows, (row) => row.idExercise);
  return new Map(
    [...byExercise].map(([id, items]) => [
      id,
      [...Map.groupBy(items, (item) => item.activity.id).values()].map(toSession),
    ]),
  );
}

/** One page of the exercises that were ever performed, the latest first. */
export async function listExercises(idUser, { q, page }) {
  const rows = await db.exercise.findMany({
    where: {
      idUser,
      activityExercises: { some: {} },
      ...(q && { name: { contains: escapeLike(q), mode: "insensitive" } }),
    },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      activityExercises: {
        orderBy: { activity: { date: "desc" } },
        take: 1,
        select: { activity: { select: { date: true } } },
      },
    },
  });
  const latestFirst = rows
    .map(({ id, name, activityExercises: [{ activity }] }) => ({
      id,
      name,
      lastDate: toIsoDate(activity.date),
    }))
    // Exercises of the same day stay in the order of their names.
    .sort((a, b) => (a.lastDate < b.lastDate) - (a.lastDate > b.lastDate));
  const { pageCount, items } = paginate(latestFirst, page);
  const sessions = await findSessions(
    idUser,
    items.map((item) => item.id),
  );
  return {
    pageCount,
    exercises: items.map((item) => {
      // None, if the last activity with it was deleted just now.
      const own = sessions.get(item.id) ?? [];
      const sets = own.flatMap((session) => session.sets);
      return {
        ...item,
        sessionCount: own.length,
        setCount: sets.length,
        heaviest: findHeaviestSet(sets),
      };
    }),
  };
}

/**
 * The history of one exercise, or null if the user has no such exercise. `records` are
 * from all sessions. Everything else is only from those between `from` and `to`:
 * `sessions` are all of them, oldest first, and `latest` is one page, newest first.
 */
export async function getExerciseHistory(idUser, id, { from, to, page }) {
  if (!z.uuid().safeParse(id).success) return null;
  const [exercise, byExercise] = await Promise.all([
    db.exercise.findFirst({ where: { id, idUser }, select: { id: true, name: true } }),
    findSessions(idUser, [id]),
  ]);
  if (!exercise) return null;
  const all = byExercise.get(id) ?? [];
  const sessions = all.filter(
    ({ date }) => (!from || date >= from) && (!to || date <= to),
  );
  const { pageCount, items } = paginate(sessions.toReversed(), page);
  return {
    exercise,
    hasHistory: all.length > 0,
    records: getRecords(all),
    totals: getSetTotals(sessions.flatMap((session) => session.sets)),
    sessions,
    pageCount,
    latest: items,
  };
}
