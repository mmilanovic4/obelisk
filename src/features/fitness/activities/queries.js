import "server-only";

import { z } from "zod";

import { MAX_SEARCH_LENGTH } from "@/features/fitness/activities/config";
import { elapsedSeconds } from "@/features/fitness/activities/elapsed";
import { toLocalTime, toOtherDate } from "@/features/fitness/activities/resolve";
import { db } from "@/lib/db";
import { storableText } from "@/lib/validation";

export const PAGE_SIZE = 25;

const single = storableText().trim().max(100).optional().catch(undefined);
const isoDate = z.iso.date().optional().catch(undefined);

/** Cuts off a long search, but never in the middle of a character such as an emoji. */
function truncateSearch(text) {
  const isSplit = text.codePointAt(MAX_SEARCH_LENGTH - 1) > 0xffff;
  return text.slice(0, MAX_SEARCH_LENGTH - (isSplit ? 1 : 0));
}

/** Reads filters from the URL and ignores anything malformed. */
export const activityFiltersSchema = z.object({
  q: z
    .string()
    .transform(truncateSearch)
    .pipe(storableText().trim())
    .optional()
    .catch(undefined),
  sport: single,
  from: isoDate,
  to: isoDate,
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

const toIsoDate = (date) => date.toISOString().slice(0, 10);

/** Prisma passes these on to LIKE, where they would match any text. */
const escapeLike = (text) => text.replace(/[\\%_]/g, "\\$&");

export async function listActivities(idUser, filters) {
  const { q, sport, from, to, page } = filters;
  const contains = { contains: q && escapeLike(q), mode: "insensitive" };
  const where = {
    idUser,
    ...(sport && { sport: { slug: sport } }),
    ...((from || to) && {
      date: {
        ...(from && { gte: new Date(from) }),
        ...(to && { lte: new Date(to) }),
      },
    }),
    ...(q && {
      OR: [
        { name: contains },
        { notes: contains },
        { sport: { name: contains } },
        { location: { name: contains } },
        { exercises: { some: { exercise: { name: contains } } } },
      ],
    }),
  };

  const [total, rows] = await Promise.all([
    db.activity.count({ where }),
    db.activity.findMany({
      where,
      orderBy: [
        { date: "desc" },
        { startedAt: { sort: "desc", nulls: "last" } },
        { createdAt: "desc" },
        { id: "desc" },
      ],
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        name: true,
        date: true,
        duration: true,
        distance: true,
        sport: { select: { name: true, slug: true, color: true } },
        location: { select: { name: true } },
        _count: { select: { exercises: true } },
      },
    }),
  ]);

  return {
    total,
    pageCount: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    activities: rows.map((row) => ({
      id: row.id,
      name: row.name,
      sport: row.sport,
      locationName: row.location?.name ?? null,
      date: toIsoDate(row.date),
      duration: row.duration,
      distance: row.distance?.toNumber() ?? null,
      exerciseCount: row._count.exercises,
    })),
  };
}

const option = { select: { id: true, name: true, slug: true } };

/** Returns a plain object that can be passed to client components. */
export async function getActivity(idUser, id) {
  if (!z.uuid().safeParse(id).success) return null;
  const row = await db.activity.findFirst({
    where: { id, idUser },
    include: {
      sport: option,
      location: option,
      exercises: {
        orderBy: { position: "asc" },
        include: { exercise: option, sets: { orderBy: { position: "asc" } } },
      },
      recordings: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { device: option },
      },
    },
  });
  if (!row) return null;

  const { startedAt, endedAt, timezone } = row;
  return {
    id: row.id,
    revision: row.revision,
    name: row.name,
    sport: row.sport,
    location: row.location,
    date: toIsoDate(row.date),
    startTime: toLocalTime(startedAt, timezone),
    endTime: toLocalTime(endedAt, timezone),
    timezone,
    /** Time between start and end, which can include breaks. */
    elapsed: elapsedSeconds(startedAt, endedAt),
    duration: row.duration,
    distance: row.distance?.toNumber() ?? null,
    notes: row.notes,
    exercises: row.exercises.map((item) => ({
      id: item.id,
      exercise: item.exercise,
      notes: item.notes,
      sets: item.sets.map((set) => ({
        id: set.id,
        reps: set.reps,
        weight: set.weight?.toNumber() ?? null,
      })),
    })),
    recordings: row.recordings.map((item) => ({
      id: item.id,
      device: item.device,
      /** Set only when it is not the activity's date. */
      otherDate: toOtherDate(item, timezone, toIsoDate(row.date)),
      startTime: toLocalTime(item.startedAt, timezone),
      endTime: toLocalTime(item.endedAt, timezone),
      duration: item.duration,
      calories: item.calories,
      averageHeartRate: item.averageHeartRate,
    })),
  };
}
