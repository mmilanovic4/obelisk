BEGIN;

-- CreateEnum
CREATE TYPE "FinanceType" AS ENUM ('INCOME', 'EXPENSE');

-- CreateTable
CREATE TABLE "FinanceCategory" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "type" "FinanceType" NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT '#64748B',
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "FinanceCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "FinanceTransaction" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "idCategory" UUID NOT NULL,
    "type" "FinanceType" NOT NULL,
    "isRefund" BOOLEAN NOT NULL DEFAULT false,
    "date" DATE NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "currency" TEXT NOT NULL,
    "merchant" TEXT,
    "description" TEXT,
    "revision" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "FinanceTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FinanceCategory_idUser_slug_key" ON "FinanceCategory"("idUser", "slug");

-- CreateIndex
CREATE UNIQUE INDEX "FinanceCategory_id_type_idUser_key" ON "FinanceCategory"("id", "type", "idUser");

-- CreateIndex
CREATE INDEX "FinanceTransaction_idUser_date_idx" ON "FinanceTransaction"("idUser", "date" DESC);

-- CreateIndex
CREATE INDEX "FinanceTransaction_idCategory_idx" ON "FinanceTransaction"("idCategory");

-- AddForeignKey
ALTER TABLE "FinanceCategory" ADD CONSTRAINT "FinanceCategory_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceTransaction" ADD CONSTRAINT "FinanceTransaction_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceTransaction" ADD CONSTRAINT "FinanceTransaction_idCategory_type_idUser_fkey" FOREIGN KEY ("idCategory", "type", "idUser") REFERENCES "FinanceCategory"("id", "type", "idUser") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Constraints that Prisma cannot express. They also hold for rows that are written
-- directly to the database. The upper bound of an amount matches the column and also
-- excludes NaN, which PostgreSQL sorts above all numbers.
ALTER TABLE "FinanceCategory"
    ADD CONSTRAINT "FinanceCategory_color_check" CHECK ("color" ~ '^#[0-9A-F]{6}$');

-- The database does not know the user's timezone, so it only refuses dates that have not
-- begun anywhere on Earth yet, which is first the case in UTC+14. The application compares
-- with the user's own date. This does not depend on the timezone of the connection, unlike
-- CURRENT_DATE. Dates only become valid with time, so a restored backup always passes.
ALTER TABLE "FinanceTransaction"
    ADD CONSTRAINT "FinanceTransaction_amount_check" CHECK ("amount" > 0 AND "amount" <= 999999999999.99),
    ADD CONSTRAINT "FinanceTransaction_currency_check" CHECK ("currency" ~ '^[A-Z]{3}$'),
    ADD CONSTRAINT "FinanceTransaction_refund_check" CHECK (NOT "isRefund" OR "type" = 'EXPENSE'),
    ADD CONSTRAINT "FinanceTransaction_date_check" CHECK ("date" >= DATE '1900-01-01' AND "date" <= (CURRENT_TIMESTAMP AT TIME ZONE 'UTC' + INTERVAL '14 hours')::date);

-- The categories a new account starts with, for the accounts that already exist.
INSERT INTO "FinanceCategory" ("id", "idUser", "type", "name", "slug", "color", "updatedAt")
SELECT gen_random_uuid(), "User"."id", initial."type"::"FinanceType", initial."name", initial."slug", initial."color", CURRENT_TIMESTAMP
FROM "User" CROSS JOIN (VALUES
    ('EXPENSE', 'Essentials', 'essentials', '#3B82F6'),
    ('EXPENSE', 'Groceries', 'groceries', '#22C55E'),
    ('EXPENSE', 'Food & Drinks', 'food-drinks', '#F59E0B'),
    ('EXPENSE', 'Food Delivery', 'food-delivery', '#F97316'),
    ('EXPENSE', 'Transportation', 'transportation', '#06B6D4'),
    ('EXPENSE', 'Shopping', 'shopping', '#EC4899'),
    ('EXPENSE', 'Health & Fitness', 'health-fitness', '#EF4444'),
    ('EXPENSE', 'Subscriptions', 'subscriptions', '#8B5CF6'),
    ('EXPENSE', 'Travel', 'travel', '#14B8A6'),
    ('EXPENSE', 'Education', 'education', '#6366F1'),
    ('EXPENSE', 'Gifts & Donations', 'gifts-donations', '#E879F9'),
    ('EXPENSE', 'Other', 'other', '#64748B'),
    ('INCOME', 'Salary & Contracting', 'salary-contracting', '#22C55E'),
    ('INCOME', 'Freelance & Side Projects', 'freelance-side-projects', '#84CC16'),
    ('INCOME', 'Other Income', 'other-income', '#64748B')
) AS initial ("type", "name", "slug", "color");

COMMIT;
