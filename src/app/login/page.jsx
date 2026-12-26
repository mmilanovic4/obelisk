import { redirect } from "next/navigation";

import { AuthScreen } from "@/components/auth-screen";
import { SignInButton } from "@/features/security/sign-in-button";
import { getCurrentUser } from "@/lib/session";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/fitness/activities");
  return (
    <AuthScreen>
      <SignInButton />
    </AuthScreen>
  );
}
