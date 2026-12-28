import "server-only";

import { z } from "zod";

import { MAX_SEARCH_LENGTH, PERIODS } from "@/features/fitness/activities/config";
import { elapsedSeconds } from "@/features/fitness/activities/elapsed";
import { toLocalTime, toOtherDate } from "@/features/fitness/activities/resolve";
import {
  getActivityCalories,
  getDayTotals,
  paginateDays,
  sumKnown,
} from "@/features/fitness/activities/totals";
import { db } from "@/lib/db";
import { storableText } from "@/lib/validation";

export const PAGE_SIZE = 25;

const single = storableText().trim().max(100).optional().catch(undefined);
const isoDate = z.iso
  .date()
  // PostgreSQL has no year 0, and the date fields start here too.
  .refine((date) => date >= "1900")
  .optional()
  .catch(undefined);

/** Cuts off a long search, but never in the middle of a character such as an emoji. */
function truncateSearch(text) {
  const isSplit = text.codePointAt(MAX_SEARCH_LENGTH - 1) > 0xffff;
  return text.slice(0, MAX_SEARCH_LENGTH - (isSplit ? 1 : 0));
}

/** Everything that an address can contain. Anything malformed is ignored. */
export const urlSchema = z.object({
  q: z
    .string()
    .transform(truncateSearch)
    .pipe(storableText().trim())
    .optional()
    .catch(undefined),
  sport: single,
  label: single,
  period: z.enum(Object.keys(PERIODS)).optional().catch(undefined),
  from: isoDate,
  to: isoDate,
  month: z
    .string()
    .regex(/^(19|[2-9]\d)\d\d-(0[1-9]|1[0-2])$/)
    .optional()
    .catch(undefined),
  day: isoDate,
  view: z.enum(["days", "calendar"]).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

/** Reads filters from the URL and ignores anything malformed. */
export const activityFiltersSchema = urlSchema.transform(
  ({ from, to, month, ...filters }) => ({
    ...filters,
    // A period has its own dates, see `resolvePeriod`.
    ...(!filters.period && { from, to }),
    // A day is in its own month, see `resolveMonth`.
    ...(!filters.day && { month }),
  }),
);

export const toIsoDate = (date) => date.toISOString().slice(0, 10);

/** Prisma passes these on to LIKE, where they would match any text. */
export const escapeLike = (text) => text.replace(/[\\%_]/g, "\\$&");

function toWhere(idUser, { q, sport, label, from, to }) {
  const contains = { contains: q && escapeLike(q), mode: "insensitive" };
  return {
    idUser,
    ...(sport && { sport: { slug: sport } }),
    ...(label && { labels: { some: { label: { slug: label } } } }),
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
        { labels: { some: { label: { name: contains } } } },
      ],
    }),
  };
}

const option = { select: { id: true, name: true, slug: true } };

/** The labels of an activity, always in the same order. */
const labels = {
  orderBy: { label: { name: "asc" } },
  select: { label: { select: { ...option.select, color: true } } },
};
const toLabels = (rows) => rows.map((row) => row.label);

async function findActivities(where, range) {
  const rows = await db.activity.findMany({
    where,
    orderBy: [
      { date: "desc" },
      { startedAt: { sort: "desc", nulls: "last" } },
      { createdAt: "desc" },
      { id: "desc" },
    ],
    ...range,
    select: {
      id: true,
      name: true,
      date: true,
      duration: true,
      distance: true,
      sport: { select: { name: true, slug: true, color: true } },
      location: { select: { name: true } },
      labels,
      recordings: { select: { idDevice: true, calories: true } },
      _count: { select: { exercises: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    sport: row.sport,
    locationName: row.location?.name ?? null,
    labels: toLabels(row.labels),
    date: toIsoDate(row.date),
    duration: row.duration,
    distance: row.distance?.toNumber() ?? null,
    calories: getActivityCalories(row.recordings),
    exerciseCount: row._count.exercises,
  }));
}

/** The totals of all matching activities, whatever page is shown. */
async function getTotals(where) {
  const [{ _count, _sum }, recordings] = await Promise.all([
    db.activity.aggregate({
      where,
      _count: { _all: true, duration: true, distance: true },
      _sum: { duration: true, distance: true },
    }),
    db.activityRecording.groupBy({
      by: ["idActivity", "idDevice"],
      where: { activity: where },
      _sum: { calories: true },
    }),
  ]);
  const byActivity = Map.groupBy(recordings, (item) => item.idActivity);
  const calories = [...byActivity.values()].map((items) =>
    getActivityCalories(
      items.map((item) => ({ idDevice: item.idDevice, calories: item._sum.calories })),
    ),
  );
  return {
    count: _count._all,
    duration: { sum: _sum.duration, known: _count.duration },
    distance: { sum: _sum.distance?.toNumber() ?? null, known: _count.distance },
    calories: sumKnown(calories),
  };
}

const groupByDay = (activities) =>
  [...Map.groupBy(activities, (activity) => activity.date)].map(([date, items]) => ({
    date,
    totals: getDayTotals(items),
    activities: items,
  }));

/** One page of whole days, newest first. */
async function listDays(where, page) {
  const counts = await db.activity.groupBy({
    by: ["date"],
    where,
    _count: { _all: true },
    orderBy: { date: "desc" },
  });
  const pages = paginateDays(
    counts.map(({ date, _count }) => ({ date, count: _count._all })),
    PAGE_SIZE,
  );
  const dates = pages[page - 1];
  const activities = dates
    ? // These dates already match, so they can replace the range of the filters.
      await findActivities({ ...where, date: { gte: dates.at(-1), lte: dates[0] } })
    : [];
  return { pageCount: Math.max(1, pages.length), days: groupByDay(activities) };
}

/**
 * Returns `activities` for the list, and `days` for the other views. The calendar gets
 * all days of its range. `from` and `to` must already be the dates of the period or of
 * the calendar's month.
 */
export async function listActivities(idUser, filters) {
  const { view, page } = filters;
  const where = toWhere(idUser, filters);
  if (view === "days") {
    const [totals, result] = await Promise.all([getTotals(where), listDays(where, page)]);
    return { totals, ...result };
  }
  if (view === "calendar") {
    const [totals, activities] = await Promise.all([
      getTotals(where),
      findActivities(where),
    ]);
    return { totals, pageCount: 1, days: groupByDay(activities) };
  }
  const [totals, activities] = await Promise.all([
    getTotals(where),
    findActivities(where, { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
  ]);
  return {
    totals,
    pageCount: Math.max(1, Math.ceil(totals.count / PAGE_SIZE)),
    activities,
  };
}

/** Returns a plain object that can be passed to client components. */
export async function getActivity(idUser, id) {
  if (!z.uuid().safeParse(id).success) return null;
  const row = await db.activity.findFirst({
    where: { id, idUser },
    include: {
      sport: { select: { ...option.select, usesExercises: true } },
      location: option,
      labels,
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
    labels: toLabels(row.labels),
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
