BEGIN;

-- AlterTable
ALTER TABLE "Sport" ADD COLUMN "color" TEXT NOT NULL DEFAULT '#64748B';

-- The sports an account starts with. All others keep the neutral default.
UPDATE "Sport" SET "color" = '#EF4444' WHERE "slug" = 'strength-training';
UPDATE "Sport" SET "color" = '#22C55E' WHERE "slug" = 'treadmill';
UPDATE "Sport" SET "color" = '#3B82F6' WHERE "slug" = 'stretching';

ALTER TABLE "Sport"
    ADD CONSTRAINT "Sport_color_check" CHECK ("color" ~ '^#[0-9A-F]{6}$');

COMMIT;
