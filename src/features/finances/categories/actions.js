"use server";

import { z } from "zod";

import {
  categoryInputSchema,
  categoryUpdateSchema,
} from "@/features/finances/categories/schema";
import * as service from "@/features/finances/categories/service";
import { revalidateFinances } from "@/features/finances/revalidate";
import { parseInput, runAction } from "@/lib/action";

export async function createCategory(input) {
  return runAction(async (user) => {
    await service.createCategory(user.id, parseInput(categoryInputSchema, input));
    revalidateFinances();
  });
}

export async function updateCategory(idInput, input) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    await service.updateCategory(user.id, id, parseInput(categoryUpdateSchema, input));
    revalidateFinances();
  });
}

export async function setCategoryArchived(idInput, isArchivedInput) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    const isArchived = parseInput(z.boolean(), isArchivedInput);
    await service.setCategoryArchived(user.id, id, isArchived);
    revalidateFinances();
  });
}

export async function deleteCategory(idInput) {
  return runAction(async (user) => {
    await service.deleteCategory(user.id, parseInput(z.uuid(), idInput));
    revalidateFinances();
  });
}
