"use server";

import { z } from "zod";

import { merchantInputSchema } from "@/features/finances/merchants/schema";
import * as service from "@/features/finances/merchants/service";
import { revalidateFinances } from "@/features/finances/revalidate";
import { parseInput, runAction } from "@/lib/action";

/** Returns the id, because the transaction form selects the new merchant. */
export async function createMerchant(input) {
  return runAction(async (user) => {
    const id = await service.createMerchant(
      user.id,
      parseInput(merchantInputSchema, input),
    );
    revalidateFinances();
    return id;
  });
}

export async function renameMerchant(idInput, input) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    await service.renameMerchant(user.id, id, parseInput(merchantInputSchema, input));
    revalidateFinances();
  });
}

export async function setMerchantArchived(idInput, isArchivedInput) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    const isArchived = parseInput(z.boolean(), isArchivedInput);
    await service.setMerchantArchived(user.id, id, isArchived);
    revalidateFinances();
  });
}

export async function deleteMerchant(idInput) {
  return runAction(async (user) => {
    await service.deleteMerchant(user.id, parseInput(z.uuid(), idInput));
    revalidateFinances();
  });
}
