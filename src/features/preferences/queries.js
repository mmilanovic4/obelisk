import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

const DEFAULTS = {
  measurementSystem: "METRIC",
  dateFormat: "DMY_DOT",
  timeFormat: "H24",
};

export const getPreferences = cache(async (idUser) => {
  const preferences = await db.userPreferences.findUnique({
    where: { idUser },
    select: { measurementSystem: true, dateFormat: true, timeFormat: true },
  });
  return preferences ?? DEFAULTS;
});
