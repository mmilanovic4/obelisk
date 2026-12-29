"use client";

import { FingerprintIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

import { PendingButton } from "@/components/pending-button";
import { callPasskey } from "@/features/security/call-passkey";
import { describePasskeyError } from "@/features/security/passkey-error";
import { authClient } from "@/lib/auth-client";
import { HOME_PATH } from "@/lib/href";

/** Browsers may load a page before it is opened, which must not sign anyone out. */
function onceOpened(callback, signal) {
  if (document.prerendering) {
    document.addEventListener("prerenderingchange", callback, {
      once: true,
      signal,
    });
  } else {
    callback();
  }
}

export function SignInButton({ isSignedIn }) {
  const router = useRouter();
  // Only the session from before this page counts, never the one created here.
  const [mustSignOut] = useState(isSignedIn);
  // Signing in has to wait, or a late sign-out could end the new session.
  const [isPending, setIsPending] = useState(mustSignOut);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!mustSignOut) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function signOut() {
      // A lost connection rejects.
      const result = await authClient.signOut().catch((error) => ({ error }));
      if (signal.aborted) return;
      if (result.error) {
        setError(
          "Could not sign out, so you may still be signed in. Reload to try again.",
        );
      }
      setIsPending(false);
    }

    onceOpened(signOut, signal);
    return () => controller.abort();
  }, [mustSignOut]);

  async function signIn() {
    setIsPending(true);
    setError(null);
    const result = await callPasskey((options) => authClient.signIn.passkey({}, options));
    if (result.error) {
      setError(describePasskeyError(result.error));
      setIsPending(false);
      return;
    }
    router.replace(HOME_PATH);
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
