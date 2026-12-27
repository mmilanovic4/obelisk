BEGIN;

-- CreateEnum
CREATE TYPE "Theme" AS ENUM ('SYSTEM', 'LIGHT', 'DARK');

-- AlterTable
ALTER TABLE "UserPreferences" ADD COLUMN "theme" "Theme" NOT NULL DEFAULT 'SYSTEM';

COMMIT;
