import "server-only";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";

import { REAUTHENTICATION_SECONDS } from "@/lib/account";
import { getAuth } from "@/lib/auth";

export const getCurrentUser = cache(async () => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  return {
    id: session.user.id,
    idSession: session.session.id,
    name: session.user.name,
    firstName: session.user.firstName,
    lastName: session.user.lastName,
    email: session.user.email,
    /** For how long this sign-in still allows passkeys to be added or removed. */
    canManagePasskeysFor: Math.max(
      0,
      session.session.createdAt.getTime() + REAUTHENTICATION_SECONDS * 1000 - Date.now(),
    ),
  };
});

/** Every protected page and server action starts with this call. */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
