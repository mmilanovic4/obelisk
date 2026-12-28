import { AuthScreen } from "@/components/auth-screen";
import { SignInButton } from "@/features/security/sign-in-button";
import { getCurrentUser } from "@/lib/session";

export const metadata = { title: "Sign in" };

/** Opening this page signs out. The browser asks for it, as rendering cannot. */
export default async function LoginPage() {
  const user = await getCurrentUser();
  return (
    <AuthScreen>
      <SignInButton isSignedIn={Boolean(user)} />
    </AuthScreen>
  );
}
