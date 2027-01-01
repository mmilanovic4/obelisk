"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { CATALOG_TYPES } from "@/features/fitness/catalog/config";
import { MAX_IMPORT_REFERENCES } from "@/features/fitness/import/config";
import { describeImport, saveImport } from "@/features/fitness/import/service";
import { parseInput, runAction } from "@/lib/action";
import { IMPORT_TOO_LARGE, isImportTooLarge } from "@/lib/import-limits";
import { slugSchema, storableText } from "@/lib/validation";

const textSchema = z.string().refine((text) => !isImportTooLarge(text), IMPORT_TOO_LARGE);

const reference = { type: z.enum(CATALOG_TYPES), slug: slugSchema };

const confirmSchema = z.strictObject({
  idImport: z.uuid(),
  text: textSchema,
  resolutions: z
    .array(
      z.discriminatedUnion("action", [
        z.strictObject({ ...reference, action: z.literal("keep"), id: z.uuid() }),
        z.strictObject({ ...reference, action: z.literal("map"), id: z.uuid() }),
        z.strictObject({
          ...reference,
          action: z.literal("create"),
          name: storableText()
            .trim()
            .min(1, "Enter a name for every new entry.")
            .max(100),
        }),
      ]),
    )
    .max(MAX_IMPORT_REFERENCES),
});

export async function previewImport(input) {
  return runAction(async (user) =>
    describeImport(user.id, parseInput(textSchema, input)),
  );
}

export async function confirmImport(input) {
  return runAction(async (user) => {
    const result = await saveImport(user.id, parseInput(confirmSchema, input));
    revalidatePath("/fitness/overview");
    revalidatePath("/fitness/activities");
    revalidatePath("/fitness/exercises", "layout");
    return result;
  });
}
