import { z } from "zod";

import { FinanceType } from "@prisma/client";
import { colorSchema, slugSchema, storableText } from "@/lib/validation";

export const categoryNameSchema = storableText()
  .trim()
  .min(1, "Enter a name.")
  .max(100);

/** The type is left out, because the past transactions of a category depend on it. */
export const categoryUpdateSchema = z.strictObject({
  name: categoryNameSchema,
  slug: slugSchema,
  color: colorSchema,
});

export const categoryInputSchema = categoryUpdateSchema.extend({
  type: z.enum(FinanceType),
});
