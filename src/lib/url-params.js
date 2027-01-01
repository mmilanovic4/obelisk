import "server-only";

import { z } from "zod";

import { PERIODS } from "@/lib/period-config";
import { truncateSearch } from "@/lib/search";
import { storableText } from "@/lib/validation";

/* What the addresses of several pages can contain. Anything malformed is ignored. */

export const searchParam = z
  .string()
  .transform(truncateSearch)
  .pipe(storableText().trim())
  .optional()
  .catch(undefined);

/** A short text, such as the slug of a catalog entry. */
export const textParam = storableText().trim().max(100).optional().catch(undefined);

export const dateParam = z.iso
  .date()
  // PostgreSQL has no year 0, and the date fields start here too.
  .refine((date) => date >= "1900")
  .optional()
  .catch(undefined);

export const monthParam = z
  .string()
  .regex(/^(19|[2-9]\d)\d\d-(0[1-9]|1[0-2])$/)
  .optional()
  .catch(undefined);

export const periodParam = z.enum(Object.keys(PERIODS)).optional().catch(undefined);

export const pageParam = z.coerce.number().int().min(1).max(100_000).catch(1);
