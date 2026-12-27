"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { CATALOG_TYPES } from "@/features/fitness/catalog/config";
import { deleteEntry, saveEntry } from "@/features/fitness/catalog/service";
import { parseInput, runAction } from "@/lib/action";
import { slugSchema, storableText } from "@/lib/validation";

const typeSchema = z.enum(CATALOG_TYPES);

const baseFields = {
  name: storableText().trim().min(1, "Enter a name.").max(100),
  slug: slugSchema,
};

const optionalText = storableText()
  .trim()
  .max(100)
  .transform((value) => value || null);

// Without one, a new entry gets the default of the database.
const color = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Choose a color.")
  .toUpperCase()
  .optional();

const schemas = {
  sports: z.strictObject({
    ...baseFields,
    // The activity form adds a sport by name only. It can then record both.
    usesDistance: z.boolean().default(true),
    usesExercises: z.boolean().default(true),
    color,
  }),
  exercises: z.strictObject(baseFields),
  locations: z.strictObject(baseFields),
  devices: z.strictObject({
    ...baseFields,
    manufacturer: optionalText,
    model: optionalText,
  }),
  labels: z.strictObject({ ...baseFields, color }),
};

export async function saveCatalogEntry(typeInput, idInput, input) {
  return runAction(async (user) => {
    const type = parseInput(typeSchema, typeInput);
    const id = parseInput(z.uuid().nullable(), idInput);
    const data = parseInput(schemas[type], input);
    const savedId = await saveEntry(user.id, type, id, data);
    revalidatePath(`/fitness/catalog/${type}`);
    return { id: savedId };
  });
}

export async function deleteCatalogEntry(typeInput, idInput) {
  return runAction(async (user) => {
    const type = parseInput(typeSchema, typeInput);
    await deleteEntry(user.id, type, parseInput(z.uuid(), idInput));
    revalidatePath(`/fitness/catalog/${type}`);
  });
}
