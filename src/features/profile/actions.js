"use server";

import { revalidatePath } from "next/cache";

import { profileSchema, saveProfile } from "@/features/profile/service";
import { parseInput, runAction } from "@/lib/action";

export async function updateProfile(input) {
  return runAction(async (user) => {
    await saveProfile(user.id, parseInput(profileSchema, input));
    revalidatePath("/", "layout"); // The sidebar shows the name on every page.
  });
}
