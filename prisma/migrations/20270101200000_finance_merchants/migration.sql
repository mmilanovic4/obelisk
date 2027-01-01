BEGIN;

-- CreateTable
CREATE TABLE "FinanceMerchant" (
    "id" UUID NOT NULL,
    "idUser" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "archivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "FinanceMerchant_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "FinanceTransaction" ADD COLUMN "idMerchant" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "FinanceMerchant_id_idUser_key" ON "FinanceMerchant"("id", "idUser");

-- CreateIndex
CREATE INDEX "FinanceTransaction_idMerchant_idx" ON "FinanceTransaction"("idMerchant");

-- AddForeignKey
ALTER TABLE "FinanceMerchant" ADD CONSTRAINT "FinanceMerchant_idUser_fkey" FOREIGN KEY ("idUser") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FinanceTransaction" ADD CONSTRAINT "FinanceTransaction_idMerchant_idUser_fkey" FOREIGN KEY ("idMerchant", "idUser") REFERENCES "FinanceMerchant"("id", "idUser") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Constraints that Prisma cannot express. Names that differ only in capital letters or
-- spaces are the same merchant, as in merchantKey() of the application.
ALTER TABLE "FinanceMerchant"
    ADD CONSTRAINT "FinanceMerchant_name_check" CHECK (btrim("name") <> '');

CREATE UNIQUE INDEX "FinanceMerchant_idUser_name_key" ON "FinanceMerchant"
    ("idUser", lower(btrim(regexp_replace(normalize("name", NFKC), '\s+', ' ', 'g'))));

-- The merchants that were written as text so far, each as it was written the last time.
-- The text stays in its column, which the application no longer uses.
INSERT INTO "FinanceMerchant" ("id", "idUser", "name", "updatedAt")
SELECT gen_random_uuid(), latest."idUser", latest."name", CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT ON ("idUser", lower(btrim(regexp_replace(normalize("merchant", NFKC), '\s+', ' ', 'g'))))
        "idUser", btrim("merchant") AS "name"
    FROM "FinanceTransaction"
    WHERE btrim(regexp_replace(normalize("merchant", NFKC), '\s+', ' ', 'g')) <> ''
    ORDER BY "idUser", lower(btrim(regexp_replace(normalize("merchant", NFKC), '\s+', ' ', 'g'))),
        "date" DESC, "createdAt" DESC, "id" DESC
) AS latest;

UPDATE "FinanceTransaction" SET "idMerchant" = "FinanceMerchant"."id"
FROM "FinanceMerchant"
WHERE "FinanceMerchant"."idUser" = "FinanceTransaction"."idUser"
    AND lower(btrim(regexp_replace(normalize("FinanceMerchant"."name", NFKC), '\s+', ' ', 'g')))
        = lower(btrim(regexp_replace(normalize("FinanceTransaction"."merchant", NFKC), '\s+', ' ', 'g')));

COMMIT;
