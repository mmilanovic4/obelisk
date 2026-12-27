BEGIN;

-- CreateTable
CREATE TABLE "Label" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#64748B',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Label_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLabel" (
    "idActivity" UUID NOT NULL,
    "idLabel" UUID NOT NULL,
    "idUser" UUID NOT NULL,

    CONSTRAINT "ActivityLabel_pkey" PRIMARY KEY ("idActivity","idLabel")
);

-- CreateIndex
CREATE UNIQUE INDEX "Label_idUser_slug_key" ON "Label"("idUser", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "Label_id_idUser_key" ON "Label"("id", "idUser");

-- CreateIndex
CREATE INDEX "ActivityLabel_idLabel_idx" ON "ActivityLabel"("idLabel");

-- AddForeignKey
ALTER TABLE "Label" ADD CONSTRAINT "Label_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLabel" ADD CONSTRAINT "ActivityLabel_idActivity_idUser_fkey" FOREIGN KEY ("idActivity", "idUser") REFERENCES "Activity"("id", "idUser") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLabel" ADD CONSTRAINT "ActivityLabel_idLabel_idUser_fkey" FOREIGN KEY ("idLabel", "idUser") REFERENCES "Label"("id", "idUser") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Label"
    ADD CONSTRAINT "Label_color_check" CHECK ("color" ~ '^#[0-9A-F]{6}$');

-- The labels a new account starts with, for the accounts that already exist.
INSERT INTO "Label" ("id", "idUser", "name", "slug", "color", "updatedAt")
SELECT gen_random_uuid(), "User"."id", initial."name", initial."slug", initial."color", CURRENT_TIMESTAMP
FROM "User" CROSS JOIN (VALUES
    ('Pain', 'pain', '#F97316'),
    ('Injury', 'injury', '#EF4444'),
    ('Interrupted', 'interrupted', '#EAB308'),
    ('Fatigue', 'fatigue', '#8B5CF6'),
    ('Poor sleep', 'poor-sleep', '#6366F1'),
    ('Stress', 'stress', '#E879F9'),
    ('Recovery', 'recovery', '#14B8A6'),
    ('Personal record', 'personal-record', '#22C55E')
) AS initial ("name", "slug", "color");

COMMIT;
