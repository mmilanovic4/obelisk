import "server-only";

import { cache } from "react";

import { db } from "@/lib/db";

const DEFAULTS = {
  theme: "SYSTEM",
  measurementSystem: "METRIC",
  dateFormat: "DMY_DOT",
  timeFormat: "H24",
};

export const getPreferences = cache(async (idUser) => {
  const preferences = await db.userPreferences.findUnique({
    where: { idUser },
    select: {
      theme: true,
      measurementSystem: true,
      dateFormat: true,
      timeFormat: true,
    },
  });
  return preferences ?? DEFAULTS;
});
