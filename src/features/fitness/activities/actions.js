"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { activityInputSchema } from "@/features/fitness/activities/schema";
import {
  removeActivity,
  saveNewActivity,
  updateActivity,
} from "@/features/fitness/activities/service";
import { parseInput, runAction } from "@/lib/action";

export async function createActivity(idInput, input) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    await saveNewActivity(user.id, id, parseInput(activityInputSchema, input));
    revalidatePath("/fitness/overview");
    revalidatePath("/fitness/activities");
    revalidatePath("/fitness/exercises", "layout");
  });
}

/** `revision` is the one that the form was opened with. */
export async function editActivity(idInput, revisionInput, input) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    const revision = parseInput(z.int().min(1), revisionInput);
    await updateActivity(user.id, id, revision, parseInput(activityInputSchema, input));
    revalidatePath("/fitness/overview");
    revalidatePath("/fitness/activities", "layout");
    revalidatePath("/fitness/exercises", "layout");
  });
}

/** `revision` is the one that the page showed. */
export async function deleteActivity(idInput, revisionInput) {
  return runAction(async (user) => {
    const id = parseInput(z.uuid(), idInput);
    const revision = parseInput(z.int().min(1), revisionInput);
    await removeActivity(user.id, id, revision);
    revalidatePath("/fitness/overview");
  });
}
