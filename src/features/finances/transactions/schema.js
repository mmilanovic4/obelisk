import { z } from "zod";

import { FinanceType } from "@prisma/client";
import { CURRENCY_CODES } from "@/features/finances/currencies";
import { findAmountProblem, toAmount, toHundredths } from "@/features/finances/money";
import { optional, optionalText, slugSchema } from "@/lib/validation";

/*
 * The manual form and the JSON import share these rules. They differ only in how they
 * refer to the category, the merchant and the type: the form uses ids and the values of
 * the database, the import slugs, names and words.
 */

const required = (message) => ({
  error: ({ input }) => (input === undefined ? "Missing, but required." : message),
});

const transactionFields = {
  date: z.iso
    // Text that is not a date needs no second message about when it was.
    .date({ ...required("Use a real date formatted as YYYY-MM-DD."), abort: true })
    .refine((value) => value >= "1900-01-01", "The date is too far in the past."),
  // A JSON number could already have lost digits before it is checked.
  amount: z
    .string(required('Write the amount in quotes, for example "1100.00".'))
    .superRefine((text, context) => {
      const message = findAmountProblem(text);
      if (message) context.addIssue({ code: "custom", message });
    })
    .transform((text) => toAmount(toHundredths(text))),
  currency: z.enum(
    CURRENCY_CODES,
    required(`Use one of the supported currencies: ${CURRENCY_CODES.join(", ")}.`),
  ),
  description: optionalText(500),
};

const REFUND = {
  message: "Only an expense can be a refund.",
  // Otherwise it would only be found once everything else is right.
  when: () => true,
};

export const transactionInputSchema = z
  .strictObject({
    ...transactionFields,
    type: z.enum(FinanceType),
    isRefund: z.boolean(),
    idCategory: z.uuid("Choose a category."),
    idMerchant: z.uuid("Choose a merchant.").nullable(),
  })
  .refine((input) => !(input?.isRefund === true && input.type === "INCOME"), {
    ...REFUND,
    path: ["isRefund"],
  });

export const MAX_IMPORT_TRANSACTIONS = 500;

export const importSchema = z.strictObject({
  transactions: z
    .array(
      z
        .strictObject({
          ...transactionFields,
          type: z.enum(["income", "expense"], required('Use "income" or "expense".')),
          refund: optional(z.boolean("Use true or false, without quotes.")),
          category: z.string(required("Use the slug of a category.")).pipe(slugSchema),
          merchant: optionalText(100),
        })
        .refine((row) => !(row?.refund === true && row.type === "income"), {
          ...REFUND,
          path: ["refund"],
        }),
      required("Use an array of transactions."),
    )
    .min(1, "Add at least one transaction.")
    .max(
      MAX_IMPORT_TRANSACTIONS,
      `An import can have at most ${MAX_IMPORT_TRANSACTIONS} transactions. Split it.`,
    ),
});
