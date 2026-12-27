"use client";

import { FingerprintIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { PendingButton } from "@/components/pending-button";
import { callPasskey } from "@/features/security/call-passkey";
import { describePasskeyError } from "@/features/security/passkey-error";
import { authClient } from "@/lib/auth-client";

export function SignInButton() {
  const router = useRouter();
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);

  async function signIn() {
    setIsPending(true);
    setError(null);
    const result = await callPasskey((options) => authClient.signIn.passkey({}, options));
    if (result.error) {
      setError(describePasskeyError(result.error));
      setIsPending(false);
      return;
    }
    router.replace("/fitness/activities");
    router.refresh();
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <PendingButton size="lg" onClick={signIn} isPending={isPending}>
        <FingerprintIcon />
        Sign in with passkey
      </PendingButton>
      <p role="alert" className="text-center text-sm text-destructive empty:hidden">
        {error}
      </p>
    </div>
  );
}
