"use server";

import { z } from "zod";

import { categoryNameSchema } from "@/features/finances/categories/schema";
import { describeImport, saveImport } from "@/features/finances/import/service";
import { revalidateFinances } from "@/features/finances/revalidate";
import { MAX_IMPORT_TRANSACTIONS } from "@/features/finances/transactions/schema";
import { parseInput, runAction } from "@/lib/action";
import { IMPORT_TOO_LARGE, isImportTooLarge } from "@/lib/import-limits";
import { getLatestDate } from "@/lib/timezone";
import { slugSchema } from "@/lib/validation";

const textSchema = z.string().refine((text) => !isImportTooLarge(text), IMPORT_TOO_LARGE);

const rowsSchema = z.array(z.int().min(0)).max(MAX_IMPORT_TRANSACTIONS);

const confirmSchema = z.strictObject({
  idImport: z.uuid(),
  text: textSchema,
  excluded: rowsSchema,
  acknowledged: rowsSchema,
  resolutions: z
    .array(
      z.discriminatedUnion("action", [
        z.strictObject({ slug: slugSchema, action: z.literal("keep"), id: z.uuid() }),
        z.strictObject({ slug: slugSchema, action: z.literal("map"), id: z.uuid() }),
        z.strictObject({
          slug: slugSchema,
          action: z.literal("create"),
          name: categoryNameSchema,
        }),
      ]),
    )
    .max(MAX_IMPORT_TRANSACTIONS),
});

export async function previewImport(input) {
  return runAction(async (user) =>
    describeImport(user.id, parseInput(textSchema, input), await getLatestDate()),
  );
}

export async function confirmImport(input) {
  return runAction(async (user) => {
    const confirmed = parseInput(confirmSchema, input);
    const result = await saveImport(user.id, confirmed, await getLatestDate());
    revalidateFinances();
    return result;
  });
}
