import "server-only";

import { z } from "zod";

import { toIsoDate } from "@/features/fitness/activities/queries";
import { sumKnown } from "@/features/fitness/activities/totals";
import { db } from "@/lib/db";

/** Anything malformed is ignored. */
export const overviewSchema = z.object({
  year: z
    .string()
    .regex(/^(19|[2-9]\d)\d\d$/)
    .transform(Number)
    .optional()
    .catch(undefined),
});

/**
 * Every day with an activity, the oldest first, with the names of its sports and the
 * total duration from `sumKnown`.
 */
export async function listActiveDays(idUser) {
  const rows = await db.activity.findMany({
    where: { idUser },
    orderBy: [{ date: "asc" }, { sport: { name: "asc" } }],
    select: { date: true, duration: true, sport: { select: { name: true } } },
  });
  const byDate = Map.groupBy(rows, (row) => toIsoDate(row.date));
  return [...byDate].map(([date, items]) => ({
    date,
    count: items.length,
    duration: sumKnown(items.map((item) => item.duration)),
    sports: [...new Set(items.map((item) => item.sport.name))],
  }));
}

/**
 * The sports with an activity in this year, with their number of activities and the total
 * duration from `sumKnown`. Activities after `today` do not count.
 */
export async function listSportTotals(idUser, year, today) {
  const end = `${year}-12-31`;
  const date = {
    gte: new Date(`${year}-01-01`),
    lte: new Date(today < end ? today : end),
  };
  const rows = await db.sport.findMany({
    where: { idUser, activities: { some: { date } } },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      color: true,
      activities: { where: { date }, select: { duration: true } },
    },
  });
  return rows.map(({ activities, ...sport }) => ({
    ...sport,
    count: activities.length,
    duration: sumKnown(activities.map((activity) => activity.duration)),
  }));
}
