"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { DateFormat, MeasurementSystem, Theme, TimeFormat } from "@prisma/client";
import { parseInput, runAction } from "@/lib/action";
import { db } from "@/lib/db";

const preferencesSchema = z.strictObject({
  theme: z.enum(Theme),
  measurementSystem: z.enum(MeasurementSystem),
  dateFormat: z.enum(DateFormat),
  timeFormat: z.enum(TimeFormat),
});

export async function savePreferences(input) {
  return runAction(async (user) => {
    const preferences = parseInput(preferencesSchema, input);
    await db.userPreferences.upsert({
      where: { idUser: user.id },
      create: { idUser: user.id, ...preferences },
      update: preferences,
    });
    revalidatePath("/", "layout");
  });
}
