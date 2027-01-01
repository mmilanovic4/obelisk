import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { after, before, beforeEach, test } from "node:test";

import { INITIAL_CATEGORIES } from "@/features/finances/categories/initial";
import { createTestDatabase } from "@/lib/test-database";

const MIGRATIONS = [
  "prisma/migrations/20270101170000_finances/migration.sql",
  "prisma/migrations/20270101180000_remove_food_delivery/migration.sql",
  "prisma/migrations/20270101190000_remove_freelance_side_projects/migration.sql",
];
const MERCHANTS_MIGRATION =
  "prisma/migrations/20270101200000_finance_merchants/migration.sql";

let drop = async () => {};
let db;
let categories;
let options;
let merchants;
let merchantOptions;
let transactions;
let queries;
let imports;
let overview;
let idUser;
let food;
let salary;

before(async () => {
  drop = await createTestDatabase();
  ({ db } = await import("@/lib/db"));
  categories = await import("@/features/finances/categories/service");
  options = await import("@/features/finances/categories/queries");
  merchants = await import("@/features/finances/merchants/service");
  merchantOptions = await import("@/features/finances/merchants/queries");
  transactions = await import("@/features/finances/transactions/service");
  queries = await import("@/features/finances/transactions/queries");
  imports = await import("@/features/finances/import/service");
  overview = await import("@/features/finances/overview/queries");
});
after(() => drop());

const addUser = async () =>
  (
    await db.user.create({
      data: {
        name: "Test",
        firstName: "Test",
        lastName: "",
        email: `${randomUUID()}@example.com`,
      },
    })
  ).id;

const addCategory = async (type, slug, owner = idUser) =>
  (await db.financeCategory.create({ data: { idUser: owner, type, slug, name: slug } })).id;

// Every test has its own user, so they do not see each other's data.
beforeEach(async () => {
  idUser = await addUser();
  food = await addCategory("EXPENSE", "food");
  salary = await addCategory("INCOME", "salary");
});

/** Writes a row directly, without the rules of the application. */
const insert = (values) =>
  db.financeTransaction.create({
    data: {
      idUser,
      idCategory: food,
      type: "EXPENSE",
      date: new Date("2026-12-05"),
      amount: "10.00",
      currency: "RSD",
      ...values,
    },
  });

const TODAY = "2026-12-29";

const input = (values) => ({
  type: "EXPENSE",
  isRefund: false,
  date: "2026-12-05",
  amount: "10.00",
  currency: "RSD",
  idCategory: food,
  idMerchant: null,
  description: null,
  ...values,
});

/** Saves a transaction like the form does and returns its id. */
async function save(values, owner = idUser) {
  const id = randomUUID();
  await transactions.saveNewTransaction(owner, id, input(values), TODAY);
  return id;
}

const list = (filters) =>
  queries.listTransactions(
    idUser,
    queries.transactionFiltersSchema.parse(filters ?? {}),
  );

const hasIssue = (path) => (error) => error.issues?.[0]?.path === path;

test("the database refuses impossible transactions", async () => {
  await insert({});
  await insert({ isRefund: true });
  await insert({ amount: "999999999999.99" });
  const invalid = [
    { amount: "0" },
    { amount: "-1" },
    { amount: "0.001" }, // Rounded to zero by the column.
    { amount: "NaN" },
    { currency: "rsd" },
    { currency: "" },
    { currency: "DINAR" },
    { type: "INCOME", idCategory: salary, isRefund: true },
    { date: new Date("1899-12-31") },
  ];
  for (const values of invalid) {
    await assert.rejects(insert(values), JSON.stringify(values));
  }
  assert.equal(await db.financeTransaction.count({ where: { idUser } }), 3);
});

test("the database accepts a date once it has begun somewhere on Earth", async () => {
  // Also on a connection whose own date is still that of the day before, or two before.
  for (const timezone of ["UTC", "Etc/GMT+12", "Etc/GMT-14"]) {
    const write = (days) =>
      db.$transaction(async (tx) => {
        await tx.$executeRawUnsafe(`SET LOCAL TIME ZONE '${timezone}'`);
        return tx.$executeRaw`
          INSERT INTO "FinanceTransaction"
            ("id", "idUser", "idCategory", "type", "date", "amount", "currency", "updatedAt")
          VALUES (gen_random_uuid(), ${idUser}::uuid, ${food}::uuid, 'EXPENSE',
            (now() AT TIME ZONE 'UTC' + INTERVAL '14 hours')::date + ${days}::int,
            1, 'RSD', now())`;
      });
    assert.equal(await write(0), 1, timezone);
    await assert.rejects(write(1), /FinanceTransaction_date_check/, timezone);
  }
});

test("the database refuses a category of another type or user", async () => {
  await assert.rejects(insert({ type: "INCOME" }), { code: "P2003" });
  await assert.rejects(insert({ idCategory: salary }), { code: "P2003" });
  const other = await addUser();
  const idCategory = await addCategory("EXPENSE", "food", other);
  await assert.rejects(insert({ idCategory }), { code: "P2003" });
});

test("a used category keeps its type and cannot be deleted", async () => {
  const { id } = await insert({});
  const where = { id: food };
  await assert.rejects(
    db.financeCategory.update({ where, data: { type: "INCOME" } }),
    /Foreign key|restrict/i,
  );
  await assert.rejects(db.financeCategory.delete({ where }), /Foreign key|restrict/i);
  const row = await db.financeTransaction.findUniqueOrThrow({ where: { id } });
  assert.equal(row.type, "EXPENSE");
});

test("a category can be renamed, recolored and archived while it is used", async () => {
  const { id } = await insert({});
  const data = { name: "Meals", slug: "meals", color: "#EF4444" };
  await categories.updateCategory(idUser, food, data);
  await categories.setCategoryArchived(idUser, food, true);
  const find = async () =>
    (await options.listCategories(idUser)).find((category) => category.id === food);
  const expected = { id: food, type: "EXPENSE", ...data, isArchived: true, usageCount: 1 };
  assert.deepEqual(await find(), expected);
  const row = await db.financeTransaction.findUniqueOrThrow({ where: { id } });
  assert.equal(row.idCategory, food);

  await assert.rejects(categories.deleteCategory(idUser, food), /Archive it instead/);
  await categories.setCategoryArchived(idUser, food, false);
  assert.deepEqual(await find(), { ...expected, isArchived: false });
});

test("a slug belongs to one category of either type", async () => {
  const data = { name: "Food", slug: "food", color: "#EF4444" };
  const isSlugIssue = (error) => error.issues[0].path === "slug";
  await assert.rejects(
    categories.createCategory(idUser, { ...data, type: "INCOME" }),
    isSlugIssue,
  );
  await assert.rejects(categories.updateCategory(idUser, salary, data), isSlugIssue);
  const other = await addUser();
  await categories.createCategory(other, { ...data, type: "INCOME" });
});

test("an unused category can be deleted, but only by its user", async () => {
  const other = await addUser();
  const data = { name: "Mine", slug: "mine", color: "#EF4444" };
  for (const change of [
    () => categories.updateCategory(other, food, data),
    () => categories.setCategoryArchived(other, food, true),
    () => categories.deleteCategory(other, food),
  ]) {
    await assert.rejects(change(), /no longer exists/);
  }
  assert.deepEqual(await options.listCategories(other), []);
  await categories.deleteCategory(idUser, food);
  await assert.rejects(categories.deleteCategory(idUser, food), /no longer exists/);
});

test("merchants are unique whatever their capital letters and spaces", async () => {
  const id = await merchants.createMerchant(idUser, { name: "Žito  Café" });
  for (const name of ["ŽITO CAFÉ", " žito café ", "Žito Cafe\u0301"]) {
    await assert.rejects(merchants.createMerchant(idUser, { name }), hasIssue("name"));
  }
  const other = await merchants.createMerchant(idUser, { name: "Zito Cafe" });
  await assert.rejects(
    merchants.renameMerchant(idUser, other, { name: "žito café" }),
    hasIssue("name"),
  );
  await merchants.renameMerchant(idUser, id, { name: "ŽITO CAFÉ" });
  await merchants.createMerchant(await addUser(), { name: "Žito Café" });
  await assert.rejects(
    db.financeMerchant.create({ data: { idUser, name: "  " } }),
    /FinanceMerchant_name_check/,
  );
});

test("a merchant can be renamed and archived while it is used", async () => {
  const idMerchant = await merchants.createMerchant(idUser, { name: "Old" });
  const id = await save({ idMerchant });
  await merchants.renameMerchant(idUser, idMerchant, { name: "New" });
  await merchants.setMerchantArchived(idUser, idMerchant, true);
  const expected = { id: idMerchant, name: "New", isArchived: true };
  assert.deepEqual(await merchantOptions.getMerchantOptions(idUser), [expected]);
  assert.deepEqual(await merchantOptions.listMerchants(idUser), [
    { ...expected, usageCount: 1 },
  ]);
  const saved = await queries.getTransaction(idUser, id);
  assert.deepEqual([saved.merchant, saved.idMerchant], ["New", idMerchant]);
  assert.equal(saved.revision, 1);

  await assert.rejects(merchants.deleteMerchant(idUser, idMerchant), /Archive it instead/);
  await merchants.setMerchantArchived(idUser, idMerchant, false);
  await transactions.updateTransaction(idUser, id, 1, input(), TODAY);
  assert.equal((await queries.getTransaction(idUser, id)).merchant, null);
  await merchants.deleteMerchant(idUser, idMerchant);
  assert.deepEqual(await merchantOptions.listMerchants(idUser), []);
});

test("merchants of other users cannot be used or changed", async () => {
  const other = await addUser();
  const foreign = await merchants.createMerchant(other, { name: "Shop" });
  for (const idMerchant of [foreign, randomUUID()]) {
    await assert.rejects(save({ idMerchant }), hasIssue("idMerchant"));
    await assert.rejects(insert({ idMerchant }), { code: "P2003" });
  }
  const id = await save();
  await assert.rejects(
    transactions.updateTransaction(idUser, id, 1, input({ idMerchant: foreign }), TODAY),
    hasIssue("idMerchant"),
  );
  for (const change of [
    () => merchants.renameMerchant(idUser, foreign, { name: "Mine" }),
    () => merchants.setMerchantArchived(idUser, foreign, true),
    () => merchants.deleteMerchant(idUser, foreign),
  ]) {
    await assert.rejects(change(), /no longer exists/);
  }
  assert.deepEqual(await merchantOptions.listMerchants(idUser), []);
});

test("a saved transaction is read back exactly", async () => {
  const values = {
    amount: "999999999999.99",
    idMerchant: await merchants.createMerchant(idUser, { name: "Example Store" }),
    description: "Notes",
    isRefund: true,
  };
  const id = await save(values);
  const { category, merchant, revision, ...saved } = await queries.getTransaction(idUser, id);
  const { idCategory, ...expected } = input(values);
  assert.deepEqual(saved, { id, ...expected });
  assert.equal(category.id, idCategory);
  assert.equal(merchant, "Example Store");
  assert.equal(revision, 1);
});

test("submitting the same form again saves it once", async () => {
  const id = randomUUID();
  const submit = (values) =>
    transactions.saveNewTransaction(idUser, id, input(values), TODAY);
  await Promise.all([submit(), submit()]);
  await submit();
  assert.equal(await db.financeTransaction.count({ where: { idUser } }), 1);
  await assert.rejects(submit({ amount: "11.00" }), /different content/);
  await transactions.removeTransaction(idUser, id, 1);
  await assert.rejects(submit(), /has been deleted since/);
  assert.equal(await db.financeTransaction.count({ where: { idUser } }), 0);
});

test("two equal transactions are both kept", async () => {
  await save();
  await save();
  assert.equal((await list()).count, 2);
});

test("a date after today is refused when saving and editing", async () => {
  await assert.rejects(save({ date: "2026-12-30" }), hasIssue("date"));
  const id = await save({ date: TODAY });
  await assert.rejects(
    transactions.updateTransaction(idUser, id, 1, input({ date: "2026-12-30" }), TODAY),
    hasIssue("date"),
  );
});

test("the category must exist, be the user's and have the same type", async () => {
  const other = await addUser();
  const foreign = await addCategory("EXPENSE", "food", other);
  for (const idCategory of [randomUUID(), foreign, salary]) {
    await assert.rejects(save({ idCategory }), hasIssue("idCategory"));
  }
  const id = await save();
  await assert.rejects(
    transactions.updateTransaction(idUser, id, 1, input({ idCategory: salary }), TODAY),
    hasIssue("idCategory"),
  );
});

test("an edit replaces everything, but only the version it was based on", async () => {
  const idMerchant = await merchants.createMerchant(idUser, { name: "Old" });
  const id = await save({ idMerchant });
  const income = input({ type: "INCOME", idCategory: salary, currency: "EUR" });
  await transactions.updateTransaction(idUser, id, 1, income, TODAY);
  const saved = await queries.getTransaction(idUser, id);
  assert.equal(saved.type, "INCOME");
  assert.equal(saved.currency, "EUR");
  assert.equal(saved.merchant, null);
  assert.equal(saved.revision, 2);
  await assert.rejects(
    transactions.updateTransaction(idUser, id, 1, input(), TODAY),
    /nothing was overwritten/,
  );
  await assert.rejects(transactions.removeTransaction(idUser, id, 1), /not deleted/);
  await transactions.removeTransaction(idUser, id, 2);
  await assert.rejects(transactions.removeTransaction(idUser, id, 2), /no longer exists/);
});

test("transactions of other users cannot be read or changed", async () => {
  const id = await save();
  const other = await addUser();
  const idCategory = await addCategory("EXPENSE", "food", other);
  assert.equal(await queries.getTransaction(other, id), null);
  assert.equal(await queries.getTransaction(idUser, "not-an-id"), null);
  await assert.rejects(
    transactions.updateTransaction(other, id, 1, input({ idCategory }), TODAY),
    /no longer exists/,
  );
  await assert.rejects(transactions.removeTransaction(other, id, 1), /no longer exists/);
  const filters = queries.transactionFiltersSchema.parse({});
  assert.equal((await queries.listTransactions(other, filters)).count, 0);
});

test("the list filters, and adds up every currency on its own", async () => {
  const idMerchant = await merchants.createMerchant(idUser, { name: "Corner Shop 100%" });
  await save({ amount: "0.10", idMerchant });
  await save({ amount: "0.20", date: "2026-11-30", description: "corner table" });
  await save({ amount: "0.05", isRefund: true });
  await save({ amount: "50.00", currency: "EUR" });
  await save({ amount: "900.00", type: "INCOME", idCategory: salary });

  const { totals, count } = await list();
  assert.equal(count, 5);
  assert.deepEqual(totals, [
    {
      currency: "RSD",
      income: "900.00",
      refunds: "0.05",
      spending: "0.25",
      net: "899.75",
      count: 4,
    },
    {
      currency: "EUR",
      income: "0.00",
      refunds: "0.00",
      spending: "50.00",
      net: "-50.00",
      count: 1,
    },
  ]);

  const counts = [
    [{ kind: "expense" }, 3],
    [{ kind: "refund" }, 1],
    [{ kind: "income" }, 1],
    [{ kind: "nonsense" }, 5],
    [{ category: "food" }, 4],
    [{ category: "missing" }, 0],
    [{ merchant: idMerchant }, 1],
    [{ merchant: randomUUID() }, 0],
    [{ merchant: "Corner" }, 5],
    [{ currency: "EUR" }, 1],
    [{ currency: "eur'" }, 5],
    [{ q: "CORNER" }, 2],
    [{ q: "%" }, 1],
    [{ from: "2026-12-01" }, 4],
    [{ to: "2026-11-30" }, 1],
    [{ from: "2026-11-30", to: "2026-12-05", currency: "RSD", kind: "expense" }, 2],
  ];
  for (const [filters, expected] of counts) {
    assert.equal((await list(filters)).count, expected, JSON.stringify(filters));
  }
});

test("pages show the latest first and none twice", async () => {
  const data = Array.from({ length: 30 }, (_, index) => ({
    ...input({ amount: `${index + 1}.00` }),
    idUser,
    date: new Date("2026-12-05"),
  }));
  await db.financeTransaction.createMany({ data });
  const latest = await save({ date: "2026-12-06" });
  const first = await list();
  const second = await list({ page: "2" });
  assert.equal(first.transactions[0].id, latest);
  assert.deepEqual([first.pageCount, first.count, second.count], [2, 31, 31]);
  const ids = [...first.transactions, ...second.transactions].map(({ id }) => id);
  assert.equal(new Set(ids).size, 31);
});

test("a currency that is no longer offered stays visible", async () => {
  await insert({ currency: "USD" });
  assert.deepEqual(await queries.getCurrencyOptions(idUser), ["RSD", "EUR", "USD"]);
  assert.equal((await list({ currency: "USD" })).totals[0].spending, "10.00");
});

const row = (values) => ({
  date: "2026-12-05",
  type: "expense",
  amount: "10.00",
  currency: "RSD",
  category: "food",
  ...values,
});

const preview = (...rows) =>
  imports.describeImport(idUser, JSON.stringify({ transactions: rows }), TODAY);

/** What the form sends if the user changes nothing. */
async function getConfirmation(...rows) {
  const { idImport, references, transactions: described } = await preview(...rows);
  const excluded = described.flatMap((item, index) =>
    item.duplicate === "saved" ? [index] : [],
  );
  const slugs = described
    .filter((_, index) => !excluded.includes(index))
    .map(({ category }) => category);
  return {
    idImport,
    text: JSON.stringify({ transactions: rows }),
    excluded,
    acknowledged: [],
    resolutions: references
      .filter(({ slug }) => slugs.includes(slug))
      .map(({ slug, id }) =>
        id ? { slug, action: "keep", id } : { slug, action: "create", name: slug },
      ),
  };
}

const confirm = (input) => imports.saveImport(idUser, input, TODAY);

const countSaved = () => db.financeTransaction.count({ where: { idUser } });

test("an import saves all rows and creates its new categories", async () => {
  const input = await getConfirmation(
    row({ amount: "0.1", merchant: "Shop" }),
    row({ amount: "20.00", currency: "EUR", category: "hobbies", refund: true }),
    row({ amount: "30.00", type: "income", category: "interest" }),
  );
  assert.equal(await countSaved(), 0); // The preview saves nothing.
  assert.deepEqual(await confirm(input), { count: 3, alreadyImported: false });
  const { transactions: saved } = await list();
  const facts = saved
    .map((item) => [item.amount, item.currency, item.type, item.isRefund, item.category.slug])
    .toSorted((a, b) => a[0].localeCompare(b[0]));
  assert.deepEqual(facts, [
    ["0.10", "RSD", "EXPENSE", false, "food"],
    ["20.00", "EUR", "EXPENSE", true, "hobbies"],
    ["30.00", "RSD", "INCOME", false, "interest"],
  ]);
  const created = await db.financeCategory.findMany({
    where: { idUser, slug: { in: ["hobbies", "interest"] } },
    orderBy: { slug: "asc" },
  });
  assert.deepEqual(
    created.map(({ type }) => type),
    ["EXPENSE", "INCOME"],
  );
});

test("an import uses the merchants with the same name and adds the others once", async () => {
  const known = await merchants.createMerchant(idUser, { name: "Example Store" });
  await merchants.setMerchantArchived(idUser, known, true);
  const rows = [
    row({ amount: "1.00", merchant: "EXAMPLE  store" }),
    row({ amount: "2.00", merchant: "Café" }),
    row({ amount: "3.00", merchant: "CAFÉ" }),
    row({ amount: "4.00" }),
    row({ amount: "5.00", merchant: "Left out" }),
  ];
  const { transactions: described } = await preview(...rows);
  assert.deepEqual(
    described.map(({ merchant, isNewMerchant }) => [merchant, isNewMerchant]),
    [
      ["Example Store", false],
      ["Café", true],
      ["CAFÉ", true],
      [null, false],
      ["Left out", true],
    ],
  );
  assert.equal((await merchantOptions.listMerchants(idUser)).length, 1);

  const input = { ...(await getConfirmation(...rows)), excluded: [4] };
  await Promise.all([confirm(input), confirm(input)]);
  const saved = await merchantOptions.listMerchants(idUser);
  assert.deepEqual(
    saved.map(({ name, usageCount }) => [name, usageCount]),
    [
      ["Café", 2],
      ["Example Store", 1],
    ],
  );
  assert.equal(saved[1].id, known);
});

test("imports at the same time add a new merchant once", async () => {
  const inputs = [
    await getConfirmation(row({ amount: "1.00", merchant: "Shop" })),
    await getConfirmation(row({ amount: "2.00", merchant: "SHOP" })),
  ];
  await Promise.all(inputs.map(confirm));
  const [{ usageCount }, ...others] = await merchantOptions.listMerchants(idUser);
  assert.equal(usageCount, 2);
  assert.deepEqual(others, []);
});

test("confirming an import again adds nothing", async () => {
  const input = await getConfirmation(row(), row({ amount: "20.00" }));
  const results = await Promise.all([confirm(input), confirm(input)]);
  assert.deepEqual(results.map(({ alreadyImported }) => alreadyImported).toSorted(), [
    false,
    true,
  ]);
  assert.equal((await confirm(input)).alreadyImported, true);
  assert.equal(await countSaved(), 2);
  await assert.rejects(confirm({ ...input, excluded: [0] }), /different content/);
});

test("rows that are saved already are left out unless they are chosen", async () => {
  await save();
  const rows = [row(), row({ amount: "20.00" })];
  const input = await getConfirmation(...rows);
  assert.deepEqual(input.excluded, [0]);
  assert.equal((await confirm(input)).count, 1);
  assert.equal(await countSaved(), 2);

  const all = (await preview(...rows)).transactions.map(({ duplicate }) => duplicate);
  assert.deepEqual(all, ["saved", "saved"]);
  const again = {
    ...input,
    idImport: randomUUID(),
    excluded: [1],
    resolutions: [{ slug: "food", action: "keep", id: food }],
  };
  await assert.rejects(confirm(again), /probably saved since the preview/);
  assert.equal(await countSaved(), 2);
  assert.equal((await confirm({ ...again, acknowledged: [0] })).count, 1);
  assert.equal(await countSaved(), 3);
});

test("two previews of the same rows cannot both be saved by accident", async () => {
  const inputs = [await getConfirmation(row()), await getConfirmation(row())];
  const results = await Promise.allSettled(inputs.map(confirm));
  assert.deepEqual(results.map(({ status }) => status).toSorted(), [
    "fulfilled",
    "rejected",
  ]);
  assert.equal(await countSaved(), 1);
});

test("imports that overlap cannot save the shared rows twice", async () => {
  const shared = row({ amount: "20.00", merchant: "Shop" });
  const first = [row({ amount: "10.00" }), shared];
  const second = [shared, row({ amount: "30.00" })];
  const inputs = [await getConfirmation(...first), await getConfirmation(...second)];
  const results = await Promise.allSettled(inputs.map(confirm));
  assert.equal(results.filter(({ status }) => status === "fulfilled").length, 1);
  assert.equal(await countSaved(), 2); // All rows of one import and none of the other.
  // Previewing both again leaves only what is missing.
  for (const rows of [first, second]) {
    const { transactions: described } = await preview(...rows);
    if (described.some(({ duplicate }) => !duplicate)) {
      assert.equal((await confirm(await getConfirmation(...rows))).count, 1);
    }
  }
  const { transactions: saved } = await list();
  assert.deepEqual(saved.map(({ amount }) => amount).toSorted(), ["10.00", "20.00", "30.00"]);
});

test("two equal purchases in one import are both saved", async () => {
  const input = await getConfirmation(row(), row());
  assert.deepEqual(input.excluded, []);
  assert.equal((await confirm(input)).count, 2);
});

test("excluded rows are not saved, and neither are their categories", async () => {
  const input = await getConfirmation(row(), row({ category: "unwanted" }));
  const resolutions = input.resolutions.filter(({ slug }) => slug === "food");
  assert.equal((await confirm({ ...input, excluded: [1], resolutions })).count, 1);
  assert.equal(await countSaved(), 1);
  assert.equal(
    await db.financeCategory.count({ where: { idUser, slug: "unwanted" } }),
    0,
  );
  const none = { ...input, idImport: randomUUID(), excluded: [0, 1] };
  await assert.rejects(confirm(none), /at least one/);
});

test("the preview refuses future dates and categories of the wrong type", async () => {
  const problem = (rows, path, message) =>
    assert.rejects(preview(...rows), (error) => {
      assert.equal(error.issues.length, 1);
      assert.equal(error.issues[0].path, path);
      assert.match(error.issues[0].message, message);
      return true;
    });
  await problem([row({ date: "2026-12-30" })], "Transaction 1 › date", /future/);
  await problem(
    [row(), row({ category: "salary", merchant: "Shop" })],
    "Transaction 2 (Shop) › category",
    /category for income/,
  );
  await problem(
    [row({ category: "new" }), row({ category: "new", type: "income" })],
    "Transaction 2 › category",
    /both income and expenses/,
  );
});

test("an import is saved completely or not at all", async () => {
  const other = await addUser();
  const foreign = await addCategory("EXPENSE", "foreign", other);
  const input = await getConfirmation(
    row({ merchant: "Shop" }),
    row({ category: "new-one" }),
  );
  for (const resolution of [
    { slug: "new-one", action: "map", id: salary },
    { slug: "new-one", action: "map", id: foreign },
    { slug: "new-one", action: "map", id: randomUUID() },
  ]) {
    const resolutions = [input.resolutions[0], resolution];
    await assert.rejects(
      confirm({ ...input, resolutions }),
      hasIssue("Transaction 2 › category"),
    );
  }
  await assert.rejects(
    imports.saveImport(idUser, input, "2026-12-04"),
    hasIssue("Transaction 1 (Shop) › date"),
  );
  assert.equal(await countSaved(), 0);
  assert.deepEqual(await merchantOptions.listMerchants(idUser), []);
  assert.equal(await db.financeCategory.count({ where: { idUser } }), 2);
  // Nothing of the failed attempts is in the way of a correct one.
  assert.equal((await confirm(input)).count, 2);
});

test("an import is refused when its categories changed since the preview", async () => {
  const unknown = await getConfirmation(row({ category: "new-one" }));
  await addCategory("EXPENSE", "new-one");
  await assert.rejects(confirm(unknown), /have changed since the preview/);

  const known = await getConfirmation(row());
  await categories.deleteCategory(idUser, food);
  await assert.rejects(confirm(known), /have changed since the preview/);
  await assert.rejects(confirm({ ...known, resolutions: [] }), /have changed since the preview/);
  assert.equal(await countSaved(), 0);
});

test("a known archived category can still be imported into", async () => {
  await categories.setCategoryArchived(idUser, food, true);
  assert.equal((await confirm(await getConfirmation(row()))).count, 1);
});

test("the overview keeps to one user, currency and range", async () => {
  assert.deepEqual(await overview.getHistory(idUser), { currencies: [], firstDate: null });
  const december = { from: "2026-12-01", to: "2026-12-31" };
  const idMerchant = await merchants.createMerchant(idUser, { name: "Shop" });
  const largest = await save({ amount: "300.00", date: "2026-12-01", idMerchant });
  await save({ amount: "20.00", date: "2026-12-29" });
  await save({ amount: "50.00", isRefund: true, idMerchant });
  await save({ amount: "900.00", type: "INCOME", idCategory: salary });
  await save({ amount: "999.00", currency: "EUR", date: "2026-12-02", idMerchant });
  await save({ amount: "999.00", date: "2026-11-30", idMerchant });
  const other = await addUser();
  const idCategory = await addCategory("EXPENSE", "food", other);
  await save({ amount: "999.00", idCategory, currency: "EUR" }, other);

  assert.deepEqual(await overview.getHistory(idUser), {
    currencies: ["RSD", "EUR"],
    firstDate: "2026-11-30",
  });
  const totals = await overview.listTotals(idUser, december);
  assert.deepEqual(
    totals.map(({ currency, income, spending, net }) => [currency, income, spending, net]),
    [
      ["RSD", "900.00", "270.00", "630.00"],
      ["EUR", "0.00", "999.00", "-999.00"],
    ],
  );
  const days = await overview.listDays(idUser, "RSD", december);
  assert.deepEqual([...new Set(days.map(({ date }) => date))].toSorted(), [
    "2026-12-01",
    "2026-12-05",
    "2026-12-29",
  ]);
  const sums = await overview.listCategorySums(idUser, "RSD", december);
  assert.deepEqual(
    sums
      .map(({ idCategory: id, isRefund, amount }) => [id, isRefund, amount])
      .toSorted((a, b) => a[1] - b[1]),
    [
      [food, false, "320.00"],
      [food, true, "50.00"],
    ],
  );
  const expenses = await overview.listLargestExpenses(idUser, "RSD", december);
  assert.deepEqual(
    expenses.map(({ amount }) => amount),
    ["300.00", "20.00"],
  );
  assert.equal(expenses[0].id, largest);
  assert.deepEqual(await overview.listPurchases(idUser, "RSD", december), [
    { merchant: { id: idMerchant, name: "Shop" }, amount: "300.00" },
  ]);
});

async function migrate(path) {
  const sql = await readFile(path, "utf8");
  // The driver sends one statement at a time, which a DO block is.
  const body = sql.replaceAll(/^(BEGIN|COMMIT);$/gm, "");
  await db.$executeRawUnsafe(`DO $migration$ BEGIN ${body} END $migration$`);
}

test("the migrations give existing accounts the initial categories", async () => {
  const users = await db.user.findMany({ orderBy: { id: "asc" } });
  await db.$executeRaw`DROP TABLE "FinanceTransaction", "FinanceMerchant", "FinanceCategory"`;
  await db.$executeRaw`DROP TYPE "FinanceType"`;

  for (const migration of MIGRATIONS) await migrate(migration);

  const bySlug = (a, b) => (a.slug < b.slug ? -1 : 1);
  for (const { id } of users) {
    const categories = await db.financeCategory.findMany({
      where: { idUser: id },
      select: { type: true, name: true, slug: true, color: true },
    });
    assert.deepEqual(categories.toSorted(bySlug), INITIAL_CATEGORIES.toSorted(bySlug));
  }
  assert.deepEqual(await db.user.findMany({ orderBy: { id: "asc" } }), users);

  // Merchants were text until the next migration.
  const other = users.find(({ id }) => id !== idUser).id;
  const add = (owner, date, merchant) => db.$executeRaw`
    INSERT INTO "FinanceTransaction"
      ("id", "idUser", "idCategory", "type", "date", "amount", "currency", "merchant", "updatedAt")
    SELECT gen_random_uuid(), "idUser", "id", "type", ${date}::date, 1, 'RSD', ${merchant}, now()
    FROM "FinanceCategory" WHERE "idUser" = ${owner}::uuid AND "slug" = 'other'`;
  await add(idUser, "2026-12-01", "ŽITO  store ");
  await add(idUser, "2026-12-03", " Žito Store");
  await add(idUser, "2026-12-02", "žito store");
  await add(idUser, "2026-12-04", "Žito Store 2");
  await add(idUser, "2026-12-05", null);
  await add(idUser, "2026-12-06", " ");
  await add(other, "2026-12-07", "Žito Store");
  const read = () => db.$queryRaw`
    SELECT "id", "idCategory", "date", "amount", "currency", "merchant", "revision",
      "createdAt", "updatedAt" FROM "FinanceTransaction" ORDER BY "date"`;
  const before = await read();
  await migrate(MERCHANTS_MIGRATION);
  assert.deepEqual(await read(), before);
  const linked = await db.financeTransaction.findMany({
    orderBy: { date: "asc" },
    select: { merchant: { select: { name: true, idUser: true } } },
  });
  const store = { name: "Žito Store", idUser };
  assert.deepEqual(
    linked.map(({ merchant }) => merchant),
    [
      ...[store, store, store],
      { ...store, name: "Žito Store 2" },
      ...[null, null],
      { ...store, idUser: other },
    ],
  );
  assert.equal(await db.financeMerchant.count(), 3);
});
