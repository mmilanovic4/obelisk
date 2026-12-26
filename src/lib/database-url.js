import { z } from "zod";

/**
 * Everything lives in the `public` schema. Migrations would follow a `schema`
 * option to another one, while the application and the backups would not.
 */
export const databaseUrlSchema = z
  .string()
  .refine(
    (value) => URL.canParse(value) && /^postgres(ql)?:$/.test(new URL(value).protocol),
    "Use a URL that starts with postgresql://.",
  )
  .refine((value) => {
    if (!URL.canParse(value)) return true; // Reported above.
    const { hostname, pathname } = new URL(value);
    return !!hostname && /^\/[^/]+$/.test(pathname);
  }, "Include the host and the name of the database.")
  .refine(
    (value) =>
      !URL.canParse(value) ||
      new URL(value).searchParams.getAll("schema").every((name) => name === "public"),
    'Remove the "schema" option. Obelisk only uses the "public" schema.',
  );
