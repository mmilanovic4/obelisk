BEGIN;

-- No longer an initial category. It stays where it is already in use.
DELETE FROM "FinanceCategory"
WHERE "slug" = 'food-delivery'
    AND NOT EXISTS (
        SELECT 1 FROM "FinanceTransaction"
        WHERE "FinanceTransaction"."idCategory" = "FinanceCategory"."id"
    );

COMMIT;
