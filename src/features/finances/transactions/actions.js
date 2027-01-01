"use server";

import { z } from "zod";

import { revalidateFinances } from "@/features/finances/revalidate";
import { transactionInputSchema } from "@/features/finances/transactions/schema";
import {
  removeTransaction,
  saveNewTransaction,
  updateTransaction,
} from "@/features/finances/transactions/service";
import { parseInput, runAction } from "@/lib/action";
import { getLatestDate } from "@/lib/timezone";

export async function createTransaction(idInput, input) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    const data = parseInput(transactionInputSchema, input);
    await saveNewTransaction(user.id, id, data, await getLatestDate());
    revalidateFinances();
  });
}

/** `revision` is the one that the form was opened with. */
export async function editTransaction(idInput, revisionInput, input) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    const revision = parseInput(z.int().min(1), revisionInput);
    const data = parseInput(transactionInputSchema, input);
    await updateTransaction(user.id, id, revision, data, await getLatestDate());
    revalidateFinances();
  });
}

/** `revision` is the one that the page showed. */
export async function deleteTransaction(idInput, revisionInput) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    const revision = parseInput(z.int().min(1), revisionInput);
    await removeTransaction(user.id, id, revision);
    revalidateFinances();
  });
}
