BEGIN;

-- AlterTable
ALTER TABLE "User" ADD COLUMN "firstName" TEXT,
ADD COLUMN "lastName" TEXT;

-- The first word becomes the first name and the rest the last name, which stays empty
-- for a single word. It can be corrected under Settings.
UPDATE "User" SET
    "firstName" = substring("name" FROM '^\s*(\S*)'),
    "lastName" = regexp_replace("name", '^\s*\S*\s*|\s+$', '', 'g');

-- Differs from the previous value only in superfluous whitespace.
UPDATE "User" SET "name" = btrim("firstName" || ' ' || "lastName")
WHERE "name" <> btrim("firstName" || ' ' || "lastName");

ALTER TABLE "User" ALTER COLUMN "firstName" SET NOT NULL,
ALTER COLUMN "lastName" SET NOT NULL;

ALTER TABLE "User"
    ADD CONSTRAINT "User_name_check" CHECK ("name" = btrim("firstName" || ' ' || "lastName"));

COMMIT;
