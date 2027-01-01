import "server-only";

import { z } from "zod";

/*
 * Rules shared by everything that is saved. Browser code must not import this
 * module, because it would then also have to download zod.
 */

/**
 * Text that comes back from PostgreSQL as it was saved. It refuses NUL characters,
 * and half of a surrogate pair would silently become a replacement character.
 */
export const storableText = () =>
  z
    .string()
    .refine(
      (value) => !value.includes("\0") && value.isWellFormed(),
      "Contains characters that cannot be saved. Remove or retype them.",
    );

/** A field that can be left out. */
export const optional = (schema) => schema.nullable().default(null);

/** Text that can be left out. Nothing but spaces is the same as no text. */
export const optionalText = (max) =>
  optional(
    storableText()
      .trim()
      .max(max)
      .transform((value) => value || null),
  );

export const colorSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Choose a color.")
  .toUpperCase();

export const slugSchema = z
  .string()
  .max(100)
  .regex(
    /^[a-z0-9]+(-[a-z0-9]+)*$/,
    "Use lowercase letters, digits and single hyphens, for example barbell-row.",
  );
