import { AuthScreen } from "@/components/auth-screen";
import { SetupPasskey } from "@/features/security/setup-passkey";

export const metadata = { title: "Set up passkey" };

export default function SetupPage() {
  return (
    <AuthScreen>
      <SetupPasskey />
    </AuthScreen>
  );
}
