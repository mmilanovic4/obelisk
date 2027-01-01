BEGIN;

-- No longer an initial category. It stays where it is already in use.
DELETE FROM "FinanceCategory"
WHERE "slug" = 'freelance-side-projects'
    AND NOT EXISTS (
        SELECT 1 FROM "FinanceTransaction"
        WHERE "FinanceTransaction"."idCategory" = "FinanceCategory"."id"
    );

COMMIT;
