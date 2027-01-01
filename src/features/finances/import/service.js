import "server-only";

import { randomUUID } from "node:crypto";

import { getCategoryOptions } from "@/features/finances/categories/queries";
import { findDuplicates } from "@/features/finances/import/duplicates";
import { describePath, parseImport } from "@/features/finances/import/parse";
import { merchantKey } from "@/features/finances/merchant";
import {
  addMissingMerchants,
  getMerchantsByKey,
} from "@/features/finances/merchants/service";
import { createTransactions } from "@/features/finances/transactions/service";
import { toIsoDate } from "@/lib/datetime";
import { db, TRANSACTION_OPTIONS } from "@/lib/db";
import { isReferenceViolation, isUniqueViolation, UserError } from "@/lib/errors";
import { claimSubmission } from "@/lib/submission";

/*
 * The preview returns a reference for every category slug in the JSON: `{ slug, type, id }`,
 * where `id` is the category that has the slug, or null if none does. Confirming sends a
 * resolution for the slugs of the rows that are imported: `{ slug }` with
 *
 * - `action: "keep", id` for the category that already had the slug in the preview,
 * - `action: "map", id` or `action: "create", name` for a slug that no category had.
 *
 * A merchant needs no choice: a row gets the one with the same name, or a new one.
 *
 * Rows are identified by their index in the JSON.
 */

/** Issues have paths such as "transactions.0.amount" until here. */
function refuse(issues, text) {
  const json = JSON.parse(text);
  throw new UserError(
    "The JSON has problems.",
    issues.map((issue) => ({
      ...issue,
      path: describePath(issue.path.replace(/idCategory$/, "category"), json),
    })),
  );
}

function parseOrThrow(text) {
  const result = parseImport(text);
  if (!result.ok) throw new UserError("The JSON has problems.", result.issues);
  return result.transactions;
}

/** "saved", "import" or null for every row, see `findDuplicates`. */
async function getDuplicates(tx, idUser, rows) {
  const dates = [...new Set(rows.map(({ date }) => date))];
  const saved = await tx.financeTransaction.findMany({
    where: { idUser, date: { in: dates.map((date) => new Date(date)) } },
    select: {
      date: true,
      type: true,
      isRefund: true,
      amount: true,
      currency: true,
      merchant: { select: { name: true } },
    },
  });
  return findDuplicates(
    rows,
    saved.map((row) => ({
      ...row,
      date: toIsoDate(row.date),
      amount: row.amount.toFixed(2),
      merchant: row.merchant?.name ?? null,
    })),
  );
}

/** A slug stands for one category, and a category has one type. */
function findTypeIssues(rows, categories) {
  const known = new Map(categories.map(({ slug, type }) => [slug, type]));
  const types = new Map();
  return rows.flatMap(({ category, type }, index) => {
    if (!types.has(category)) types.set(category, known.get(category) ?? type);
    if (types.get(category) === type) return [];
    const message = known.has(category)
      ? `"${category}" is a category for ${type === "INCOME" ? "expenses" : "income"}.`
      : `"${category}" is used for both income and expenses. Use two different slugs.`;
    return [{ path: `transactions.${index}.category`, message }];
  });
}

/** Validates and describes an import. It never writes anything. */
export async function describeImport(idUser, text, today) {
  const rows = parseOrThrow(text);
  const [categories, merchants, duplicates] = await Promise.all([
    getCategoryOptions(idUser),
    getMerchantsByKey(db, idUser),
    getDuplicates(db, idUser, rows),
  ]);
  const futureIssues = rows.flatMap(({ date }, index) =>
    date > today
      ? [{ path: `transactions.${index}.date`, message: "The date is in the future." }]
      : [],
  );
  const issues = [...futureIssues, ...findTypeIssues(rows, categories)];
  if (issues.length) refuse(issues, text);

  const ids = new Map(categories.map(({ slug, id }) => [slug, id]));
  const types = new Map(rows.map(({ category, type }) => [category, type]));
  return {
    idImport: randomUUID(),
    categories,
    references: [...types].map(([slug, type]) => ({
      slug,
      type,
      id: ids.get(slug) ?? null,
    })),
    transactions: rows.map((row, index) => {
      const merchant = merchants.get(merchantKey(row.merchant));
      return {
        ...row,
        merchant: merchant?.name ?? row.merchant,
        isNewMerchant: !!row.merchant && !merchant,
        duplicate: duplicates[index],
      };
    }),
  };
}

const optionsChanged = () =>
  new UserError(
    "The categories or merchants have changed since the preview. Nothing was saved. Validate the JSON again.",
  );

/**
 * Returns the category id for every slug, creating what the user chose to create. It
 * refuses to continue when a slug no longer means what the preview showed.
 */
async function resolveCategories(tx, idUser, rows, resolutions) {
  const types = new Map(rows.map(({ category, type }) => [category, type]));
  const existing = await tx.financeCategory.findMany({
    where: { idUser, slug: { in: [...types.keys()] } },
    select: { id: true, slug: true },
  });
  const existingIds = new Map(existing.map(({ slug, id }) => [slug, id]));
  const chosen = new Map(resolutions.map((item) => [item.slug, item]));

  const ids = new Map();
  const created = [];
  for (const [slug, type] of types) {
    const resolution = chosen.get(slug);
    const expectedId = resolution?.action === "keep" ? resolution.id : undefined;
    if (!resolution || existingIds.get(slug) !== expectedId) throw optionsChanged();
    // The owner and type of a given id are checked together with the rows.
    const id = resolution.action === "create" ? randomUUID() : resolution.id;
    if (resolution.action === "create") {
      created.push({ id, idUser, type, slug, name: resolution.name });
    }
    ids.set(slug, id);
  }
  if (created.length) await tx.financeCategory.createMany({ data: created });
  return ids;
}

/**
 * Imports the rows of the confirmed text that are not `excluded`, together with new
 * categories and merchants, or nothing at all. `acknowledged` are the rows that the user imports
 * although the preview said that they are probably saved already. `alreadyImported` means
 * that an earlier request with the same id did it.
 */
export async function saveImport(idUser, input, today) {
  const { idImport, text, excluded, acknowledged, resolutions } = input;
  const rows = parseOrThrow(text);
  const selected = rows
    .map((row, index) => ({ row, index }))
    .filter(({ index }) => !excluded.includes(index));
  if (!selected.length) throw new UserError("Select at least one transaction.");
  if (new Set(resolutions.map(({ slug }) => slug)).size !== resolutions.length) {
    throw new UserError("The import has two choices for the same category.");
  }

  try {
    const isNew = await db.$transaction(async (tx) => {
      // Imports wait for each other here, so the second one sees what the first one added
      // when it looks for duplicates.
      await tx.$queryRaw`SELECT 1 FROM "public"."User" WHERE "id" = ${idUser}::uuid FOR UPDATE`;
      const content = { text, excluded, acknowledged, resolutions };
      if (!(await claimSubmission(tx, idUser, idImport, content, "transactions"))) {
        return false;
      }
      const duplicates = await getDuplicates(tx, idUser, rows);
      const isUnexpected = ({ index }) =>
        duplicates[index] === "saved" && !acknowledged.includes(index);
      if (selected.some(isUnexpected)) {
        throw new UserError(
          "Some of these transactions were probably saved since the preview. Nothing was saved now. Validate the JSON again.",
        );
      }
      const ids = await resolveCategories(
        tx,
        idUser,
        selected.map(({ row }) => row),
        resolutions,
      );
      const merchants = await addMissingMerchants(
        tx,
        idUser,
        selected.map(({ row }) => row.merchant),
      );
      await createTransactions(
        tx,
        idUser,
        selected.map(({ row: { category, merchant, ...row }, index }) => ({
          id: randomUUID(),
          path: `transactions.${index}.`,
          input: {
            ...row,
            idCategory: ids.get(category),
            idMerchant: merchants.get(merchantKey(merchant))?.id ?? null,
          },
        })),
        today,
      );
      return true;
    }, TRANSACTION_OPTIONS);
    return { count: selected.length, alreadyImported: !isNew };
  } catch (error) {
    if (error instanceof UserError && error.issues.length) refuse(error.issues, text);
    // A category or merchant was created or deleted while this transaction was running.
    if (isUniqueViolation(error) || isReferenceViolation(error)) throw optionsChanged();
    throw error;
  }
}
